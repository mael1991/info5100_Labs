const amqp = require('amqplib');
require('dotenv').config();

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';

async function main() {
    // Parse arguments
    const args = process.argv.slice(2);
    const serviceArgIndex = args.indexOf('--service');
    
    if (serviceArgIndex === -1 || !args[serviceArgIndex + 1]) {
        console.error('Usage: npm run runbook:replay -- --service <service-name>');
        console.error('Example: npm run runbook:replay -- --service payment-service');
        process.exit(1);
    }
    
    const serviceName = args[serviceArgIndex + 1];
    const dlqName = `${serviceName}.dlq`;
    
    console.log(`Connecting to RabbitMQ at ${RABBITMQ_URL}...`);
    let connection;
    try {
        connection = await amqp.connect(RABBITMQ_URL);
    } catch (err) {
        console.error('Failed to connect to RabbitMQ:', err.message);
        process.exit(1);
    }

    const channel = await connection.createChannel();
    
    console.log(`\nInspecting Dead Letter Queue: ${dlqName}`);
    
    // Check queue status
    try {
        const q = await channel.checkQueue(dlqName);
        console.log(`Found ${q.messageCount} messages in ${dlqName}.`);
        
        if (q.messageCount === 0) {
            console.log('The DLQ is completely empty. Nothing to do!');
            await channel.close();
            await connection.close();
            process.exit(0);
        }
    } catch (err) {
        if (err.message.includes('NOT_FOUND')) {
            console.error(`Error: The DLQ '${dlqName}' does not exist.`);
        } else {
            console.error('Error checking queue:', err.message);
        }
        await connection.close();
        process.exit(1);
    }

    console.log('Beginning replay back to main exchange...\n');
    let replayedCount = 0;

    // Use a loop of get() instead of consume() to avoid fetching new messages that arrive during replay
    while (true) {
        const msg = await channel.get(dlqName, { noAck: false });
        if (!msg) {
            break; // No more messages currently in the queue
        }

        const routingKey = msg.fields.routingKey;
        const originalPayload = msg.content.toString();
        
        // Remove 'x-retry-count' and 'x-last-error' so the message is treated as fresh
        const headers = { ...msg.properties.headers };
        delete headers['x-retry-count'];
        delete headers['x-last-error'];

        // If the routing key ended in '.failed' (from DLX routing), strip it away so it matches original
        const originalRoutingKey = routingKey.replace(/\.failed$/, '');

        // Publish to the main exchange
        channel.publish(EVENT_EXCHANGE, originalRoutingKey, Buffer.from(originalPayload), {
            persistent: msg.properties.deliveryMode === 2,
            contentType: msg.properties.contentType,
            messageId: msg.properties.messageId,
            headers: headers
        });

        // Ack the dead letter to delete it from DLQ
        channel.ack(msg);
        replayedCount++;
        
        console.log(`[x] Replayed message (ID: ${msg.properties.messageId || 'unknown'}) -> ${originalRoutingKey}`);
    }

    console.log(`\nSuccess! Replayed ${replayedCount} messages to ${EVENT_EXCHANGE}.`);
    
    await channel.close();
    await connection.close();
    process.exit(0);
}

main().catch(err => {
    console.error('Unexpected error:', err);
    process.exit(1);
});
