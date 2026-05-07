const { Builder, By, until } = require('selenium-webdriver');
// Testing on Chrome using Chromedriver
require('chromedriver'); 
const path = require('path');

describe('E-Commerce Authentication Flow', () => {
    let driver;

    // We serve the local file for testing purposes without needing a separate frontend web server
    const localHtmlPath = 'file://' + path.resolve(__dirname, 'index.html');

    beforeAll(async () => {
        // Build Chrome Driver
        driver = await new Builder().forBrowser('chrome').build();
    });

    afterAll(async () => {
        // Close browser after tests finish
        if (driver) {
            await driver.quit();
        }
    });

    test('should register a new user successfully', async () => {
        await driver.get(localHtmlPath);

        // Wait for page load
        await driver.wait(until.elementLocated(By.id('auth-section')), 5000);

        // Click 'Register' mode toggle
        const toggleMode = await driver.findElement(By.id('toggle-auth-mode'));
        await toggleMode.click();

        // Ensure title changed to Register
        const authTitle = await driver.findElement(By.id('auth-title')).getText();
        expect(authTitle).toBe('Register');

        // Fill out form
        await driver.findElement(By.id('email')).sendKeys('test_selenium@example.com');
        await driver.findElement(By.id('password')).sendKeys('mypassword123');
        // Let role default to buyer for this test

        // Submit form
        const authBtn = await driver.findElement(By.id('auth-btn'));
        await authBtn.click();

        // Wait for success message or failure
        const msgEl = await driver.wait(until.elementLocated(By.id('auth-message')), 5000);
        await driver.wait(async () => {
            const text = await msgEl.getText();
            return text.length > 0;
        }, 5000);

        const resultText = await msgEl.getText();
        // The API might throw an error if the user already exists (if ran multiple times)
        // Adjusting expectation to account for either success or user exists
        expect(
            resultText.includes('Registration successful') || resultText.includes('User already exists')
        ).toBeTruthy();
    }, 15000); // Higher timeout for Selenium actions

});
