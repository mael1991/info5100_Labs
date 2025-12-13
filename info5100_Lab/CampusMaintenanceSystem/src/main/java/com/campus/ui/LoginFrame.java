package com.campus.ui;

import com.campus.database.DatabaseManager;
import com.campus.database.dao.UserDAO;
import com.campus.model.User;

import javax.swing.*;
import java.awt.*;
import java.sql.SQLException;

/**
 * Login screen for user authentication
 */
public class LoginFrame extends JFrame {
    private JTextField usernameField;
    private JPasswordField passwordField;
    private JButton loginButton;
    private UserDAO userDAO;

    public LoginFrame() {
        this.userDAO = new UserDAO();
        initComponents();
    }

    private void initComponents() {
        setTitle("Campus Maintenance System - Login");
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setSize(450, 400);
        setLocationRelativeTo(null);
        setResizable(false);
        
        // Request focus for the frame
        setAlwaysOnTop(true);
        setAlwaysOnTop(false);

        // Main panel with gradient background
        JPanel mainPanel = new JPanel() {
            @Override
            protected void paintComponent(Graphics g) {
                super.paintComponent(g);
                Graphics2D g2d = (Graphics2D) g;
                g2d.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
                int w = getWidth(), h = getHeight();
                Color color1 = new Color(41, 128, 185);
                Color color2 = new Color(109, 213, 250);
                GradientPaint gp = new GradientPaint(0, 0, color1, 0, h, color2);
                g2d.setPaint(gp);
                g2d.fillRect(0, 0, w, h);
            }
        };
        mainPanel.setLayout(new GridBagLayout());
        GridBagConstraints gbc = new GridBagConstraints();
        gbc.insets = new Insets(10, 10, 10, 10);

        // Title
        JLabel titleLabel = new JLabel("Campus Maintenance System");
        titleLabel.setFont(new Font("Arial", Font.BOLD, 24));
        titleLabel.setForeground(Color.WHITE);
        gbc.gridx = 0;
        gbc.gridy = 0;
        gbc.gridwidth = 2;
        mainPanel.add(titleLabel, gbc);

        // Subtitle
        JLabel subtitleLabel = new JLabel("Please login to continue");
        subtitleLabel.setFont(new Font("Arial", Font.PLAIN, 14));
        subtitleLabel.setForeground(Color.WHITE);
        gbc.gridy = 1;
        mainPanel.add(subtitleLabel, gbc);

        // Login panel
        JPanel loginPanel = new JPanel();
        loginPanel.setLayout(new GridBagLayout());
        loginPanel.setBackground(Color.WHITE);
        loginPanel.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createLineBorder(new Color(52, 152, 219), 2),
                BorderFactory.createEmptyBorder(20, 20, 20, 20)));

        GridBagConstraints lpGbc = new GridBagConstraints();
        lpGbc.insets = new Insets(5, 5, 5, 5);
        lpGbc.fill = GridBagConstraints.HORIZONTAL;

        // Username
        JLabel usernameLabel = new JLabel("Username:");
        usernameLabel.setFont(new Font("Arial", Font.BOLD, 14));
        lpGbc.gridx = 0;
        lpGbc.gridy = 0;
        loginPanel.add(usernameLabel, lpGbc);

        usernameField = new JTextField(20);
        usernameField.setFont(new Font("Arial", Font.PLAIN, 14));
        usernameField.setPreferredSize(new Dimension(200, 30));
        usernameField.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createLineBorder(Color.GRAY, 1),
                BorderFactory.createEmptyBorder(5, 5, 5, 5)));
        usernameField.setBackground(Color.WHITE);
        usernameField.setForeground(Color.BLACK);
        usernameField.setCaretColor(Color.BLACK);
        usernameField.setEnabled(true);
        usernameField.setEditable(true);
        lpGbc.gridx = 1;
        loginPanel.add(usernameField, lpGbc);

        // Password
        JLabel passwordLabel = new JLabel("Password:");
        passwordLabel.setFont(new Font("Arial", Font.BOLD, 14));
        lpGbc.gridx = 0;
        lpGbc.gridy = 1;
        loginPanel.add(passwordLabel, lpGbc);

        passwordField = new JPasswordField(20);
        passwordField.setFont(new Font("Arial", Font.PLAIN, 14));
        passwordField.setPreferredSize(new Dimension(200, 30));
        passwordField.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createLineBorder(Color.GRAY, 1),
                BorderFactory.createEmptyBorder(5, 5, 5, 5)));
        passwordField.setBackground(Color.WHITE);
        passwordField.setForeground(Color.BLACK);
        passwordField.setCaretColor(Color.BLACK);
        passwordField.setEnabled(true);
        passwordField.setEditable(true);
        passwordField.setEchoChar('•');
        lpGbc.gridx = 1;
        loginPanel.add(passwordField, lpGbc);

        // Login button
        loginButton = new JButton("Login");
        loginButton.setFont(new Font("Arial", Font.BOLD, 16));
        loginButton.setBackground(new Color(52, 152, 219)); // Bright Blue
        loginButton.setForeground(Color.BLACK);
        loginButton.setFocusPainted(false);
        loginButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        loginButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        loginButton.addActionListener(e -> performLogin());
        lpGbc.gridx = 0;
        lpGbc.gridy = 2;
        lpGbc.gridwidth = 2;
        lpGbc.insets = new Insets(15, 5, 5, 5);
        loginPanel.add(loginButton, lpGbc);

        gbc.gridy = 2;
        gbc.gridwidth = 2;
        mainPanel.add(loginPanel, gbc);

        // Demo credentials info
        JLabel demoLabel = new JLabel("<html><center>Demo Credentials:<br>" +
                "student1/password123<br>admin1/password123<br>tech1/password123</center></html>");
        demoLabel.setFont(new Font("Arial", Font.PLAIN, 11));
        demoLabel.setForeground(Color.WHITE);
        gbc.gridy = 3;
        mainPanel.add(demoLabel, gbc);

        add(mainPanel);

        // Enter key listener
        passwordField.addActionListener(e -> performLogin());
        
        // Request focus for username field when window opens
        SwingUtilities.invokeLater(() -> {
            usernameField.requestFocusInWindow();
        });
    }

    private void performLogin() {
        String username = usernameField.getText().trim();
        String password = new String(passwordField.getPassword());

        if (username.isEmpty() || password.isEmpty()) {
            JOptionPane.showMessageDialog(this,
                    "Please enter username and password",
                    "Login Error",
                    JOptionPane.ERROR_MESSAGE);
            return;
        }

        // Show loading cursor
        setCursor(Cursor.getPredefinedCursor(Cursor.WAIT_CURSOR));
        loginButton.setEnabled(false);

        // Perform authentication in background
        SwingWorker<User, Void> worker = new SwingWorker<>() {
            @Override
            protected User doInBackground() throws Exception {
                return userDAO.authenticate(username, password);
            }

            @Override
            protected void done() {
                setCursor(Cursor.getDefaultCursor());
                loginButton.setEnabled(true);

                try {
                    User user = get();
                    if (user != null) {
                        openDashboard(user);
                    } else {
                        JOptionPane.showMessageDialog(LoginFrame.this,
                                "Invalid username or password",
                                "Login Failed",
                                JOptionPane.ERROR_MESSAGE);
                        passwordField.setText("");
                    }
                } catch (Exception ex) {
                    JOptionPane.showMessageDialog(LoginFrame.this,
                            "Error during login: " + ex.getMessage(),
                            "Error",
                            JOptionPane.ERROR_MESSAGE);
                    ex.printStackTrace();
                }
            }
        };
        worker.execute();
    }

    private void openDashboard(User user) {
        SwingUtilities.invokeLater(() -> {
            JFrame dashboard;
            String roleName = user.getRole().getRoleName();

            switch (roleName) {
                case "Student":
                    dashboard = new StudentDashboard(user);
                    break;
                case "University Admin":
                    dashboard = new AdminDashboard(user);
                    break;
                case "Maintenance Technician":
                    dashboard = new TechnicianDashboard(user);
                    break;
                default:
                    JOptionPane.showMessageDialog(this,
                            "Unknown role: " + roleName,
                            "Error",
                            JOptionPane.ERROR_MESSAGE);
                    return;
            }

            dashboard.setVisible(true);
            dispose();
        });
    }
}
