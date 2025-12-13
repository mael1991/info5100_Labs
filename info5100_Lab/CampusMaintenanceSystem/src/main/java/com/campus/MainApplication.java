package com.campus;

import com.campus.database.DatabaseManager;
import com.campus.ui.LoginFrame;

import javax.swing.*;

/**
 * Main Application Entry Point
 */
public class MainApplication {
    public static void main(String[] args) {
        // Test database connection
        DatabaseManager dbManager = DatabaseManager.getInstance();
        if (!dbManager.testConnection()) {
            JOptionPane.showMessageDialog(null,
                    "Cannot connect to database. Please ensure MySQL Docker container is running.\n\n" +
                    "Run: docker-compose up -d",
                    "Database Connection Error",
                    JOptionPane.ERROR_MESSAGE);
            System.exit(1);
        }

        System.out.println("Database connection successful!");
        System.out.println("Connection pool stats: " + dbManager.getPoolStats());

        // Set system look and feel
        try {
            UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
        } catch (Exception e) {
            e.printStackTrace();
        }

        // Launch login screen
        SwingUtilities.invokeLater(() -> {
            LoginFrame loginFrame = new LoginFrame();
            loginFrame.setVisible(true);
        });
    }
}
