package com.campus.ui;

import com.campus.database.dao.EnterpriseDAO;
import com.campus.database.dao.MaintenanceRequestDAO;
import com.campus.model.Enterprise;
import com.campus.model.MaintenanceRequest;
import com.campus.model.User;

import javax.swing.*;
import javax.swing.table.DefaultTableModel;
import java.awt.*;
import java.math.BigDecimal;
import java.sql.SQLException;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Student Dashboard
 * Work Request #1: Student submits Maintenance Request to University Admin
 */
public class StudentDashboard extends JFrame {
    private User currentUser;
    private MaintenanceRequestDAO requestDAO;
    private EnterpriseDAO enterpriseDAO;
    private JTable requestTable;
    private DefaultTableModel tableModel;
    private JButton createRequestButton;
    private JButton refreshButton;
    private JButton logoutButton;
    private JLabel statsLabel;

    public StudentDashboard(User user) {
        this.currentUser = user;
        this.requestDAO = new MaintenanceRequestDAO();
        this.enterpriseDAO = new EnterpriseDAO();
        initComponents();
        loadRequests();
    }

    private void initComponents() {
        setTitle("Campus Maintenance System - Student Dashboard");
        setSize(1000, 600);
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setLocationRelativeTo(null);

        // Main panel
        JPanel mainPanel = new JPanel(new BorderLayout(10, 10));
        mainPanel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        // Top panel with user info
        JPanel topPanel = new JPanel(new BorderLayout());
        topPanel.setBackground(new Color(41, 128, 185));
        topPanel.setBorder(BorderFactory.createEmptyBorder(15, 15, 15, 15));

        JLabel welcomeLabel = new JLabel("Welcome, " + currentUser.getFullName() + " (Student)");
        welcomeLabel.setFont(new Font("Arial", Font.BOLD, 18));
        welcomeLabel.setForeground(Color.WHITE);
        topPanel.add(welcomeLabel, BorderLayout.WEST);

        JPanel userInfoPanel = new JPanel(new FlowLayout(FlowLayout.RIGHT));
        userInfoPanel.setOpaque(false);
        JLabel enterpriseLabel = new JLabel("Enterprise: " + currentUser.getEnterprise().getName());
        enterpriseLabel.setForeground(Color.WHITE);
        enterpriseLabel.setFont(new Font("Arial", Font.PLAIN, 12));
        userInfoPanel.add(enterpriseLabel);
        topPanel.add(userInfoPanel, BorderLayout.EAST);

        mainPanel.add(topPanel, BorderLayout.NORTH);

        // Center panel with table
        JPanel centerPanel = new JPanel(new BorderLayout(5, 5));
        
        // Stats panel
        JPanel statsPanel = new JPanel(new FlowLayout(FlowLayout.LEFT));
        statsLabel = new JLabel();
        statsLabel.setFont(new Font("Arial", Font.BOLD, 14));
        statsPanel.add(statsLabel);
        centerPanel.add(statsPanel, BorderLayout.NORTH);

        // Table
        String[] columns = {"ID", "Title", "Location", "Category", "Priority", "Status", "Submission Date"};
        tableModel = new DefaultTableModel(columns, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        requestTable = new JTable(tableModel);
        requestTable.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
        requestTable.setRowHeight(25);
        requestTable.getTableHeader().setReorderingAllowed(false);
        
        JScrollPane scrollPane = new JScrollPane(requestTable);
        centerPanel.add(scrollPane, BorderLayout.CENTER);

        mainPanel.add(centerPanel, BorderLayout.CENTER);

        // Bottom panel with buttons
        JPanel bottomPanel = new JPanel(new FlowLayout(FlowLayout.CENTER, 10, 10));
        
        createRequestButton = new JButton("✚ Create New Maintenance Request");
        createRequestButton.setFont(new Font("Arial", Font.BOLD, 15));
        createRequestButton.setBackground(new Color(46, 204, 113)); // Green
        createRequestButton.setForeground(Color.BLACK);
        createRequestButton.setFocusPainted(false);
        createRequestButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        createRequestButton.setBorder(BorderFactory.createEmptyBorder(12, 25, 12, 25));
        createRequestButton.addActionListener(e -> createNewRequest());
        bottomPanel.add(createRequestButton);

        refreshButton = new JButton("🔄 Refresh");
        refreshButton.setFont(new Font("Arial", Font.BOLD, 14));
        refreshButton.setBackground(new Color(52, 152, 219)); // Blue
        refreshButton.setForeground(Color.BLACK);
        refreshButton.setFocusPainted(false);
        refreshButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        refreshButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        refreshButton.addActionListener(e -> loadRequests());
        bottomPanel.add(refreshButton);

        JButton viewDetailsButton = new JButton("📋 View Details");
        viewDetailsButton.setFont(new Font("Arial", Font.BOLD, 14));
        viewDetailsButton.setBackground(new Color(241, 196, 15)); // Yellow/Gold
        viewDetailsButton.setForeground(Color.BLACK);
        viewDetailsButton.setFocusPainted(false);
        viewDetailsButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        viewDetailsButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        viewDetailsButton.addActionListener(e -> viewRequestDetails());
        bottomPanel.add(viewDetailsButton);

        logoutButton = new JButton("🚪 Logout");
        logoutButton.setFont(new Font("Arial", Font.BOLD, 14));
        logoutButton.setBackground(new Color(231, 76, 60)); // Red
        logoutButton.setForeground(Color.BLACK);
        logoutButton.setFocusPainted(false);
        logoutButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        logoutButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        logoutButton.addActionListener(e -> logout());
        bottomPanel.add(logoutButton);

        mainPanel.add(bottomPanel, BorderLayout.SOUTH);

        add(mainPanel);
    }

    private void loadRequests() {
        SwingWorker<List<MaintenanceRequest>, Void> worker = new SwingWorker<>() {
            @Override
            protected List<MaintenanceRequest> doInBackground() throws Exception {
                return requestDAO.getRequestsByRequester(currentUser.getId());
            }

            @Override
            protected void done() {
                try {
                    List<MaintenanceRequest> requests = get();
                    tableModel.setRowCount(0);
                    DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM/dd/yyyy HH:mm");

                    for (MaintenanceRequest request : requests) {
                        tableModel.addRow(new Object[]{
                                request.getId(),
                                request.getTitle(),
                                request.getLocation(),
                                request.getCategory(),
                                request.getPriority().getDisplayName(),
                                request.getStatus().getDisplayName(),
                                request.getSubmissionDate().format(formatter)
                        });
                    }

                    statsLabel.setText("Total Requests: " + requests.size());
                } catch (Exception ex) {
                    JOptionPane.showMessageDialog(StudentDashboard.this,
                            "Error loading requests: " + ex.getMessage(),
                            "Error",
                            JOptionPane.ERROR_MESSAGE);
                }
            }
        };
        worker.execute();
    }

    private void createNewRequest() {
        JDialog dialog = new JDialog(this, "Create Maintenance Request", true);
        dialog.setSize(500, 500);
        dialog.setLocationRelativeTo(this);

        JPanel panel = new JPanel(new GridBagLayout());
        panel.setBorder(BorderFactory.createEmptyBorder(20, 20, 20, 20));
        GridBagConstraints gbc = new GridBagConstraints();
        gbc.insets = new Insets(5, 5, 5, 5);
        gbc.fill = GridBagConstraints.HORIZONTAL;

        // Title
        gbc.gridx = 0; gbc.gridy = 0;
        panel.add(new JLabel("Title:"), gbc);
        JTextField titleField = new JTextField(30);
        gbc.gridx = 1;
        panel.add(titleField, gbc);

        // Location
        gbc.gridx = 0; gbc.gridy = 1;
        panel.add(new JLabel("Location:"), gbc);
        JTextField locationField = new JTextField(30);
        gbc.gridx = 1;
        panel.add(locationField, gbc);

        // Category
        gbc.gridx = 0; gbc.gridy = 2;
        panel.add(new JLabel("Category:"), gbc);
        String[] categories = {"Electrical", "Plumbing", "HVAC", "Carpentry", "Security", "Cleaning", "Other"};
        JComboBox<String> categoryCombo = new JComboBox<>(categories);
        gbc.gridx = 1;
        panel.add(categoryCombo, gbc);

        // Priority
        gbc.gridx = 0; gbc.gridy = 3;
        panel.add(new JLabel("Priority:"), gbc);
        JComboBox<MaintenanceRequest.Priority> priorityCombo = new JComboBox<>(MaintenanceRequest.Priority.values());
        gbc.gridx = 1;
        panel.add(priorityCombo, gbc);

        // Description
        gbc.gridx = 0; gbc.gridy = 4;
        gbc.anchor = GridBagConstraints.NORTH;
        panel.add(new JLabel("Description:"), gbc);
        JTextArea descArea = new JTextArea(8, 30);
        descArea.setLineWrap(true);
        descArea.setWrapStyleWord(true);
        JScrollPane descScroll = new JScrollPane(descArea);
        gbc.gridx = 1;
        gbc.fill = GridBagConstraints.BOTH;
        gbc.weightx = 1.0;
        gbc.weighty = 1.0;
        panel.add(descScroll, gbc);

        // Buttons
        JPanel buttonPanel = new JPanel(new FlowLayout(FlowLayout.CENTER));
        JButton submitButton = new JButton("Submit Request");
        submitButton.setBackground(new Color(46, 204, 113));
        submitButton.setForeground(Color.BLACK);
        submitButton.setFocusPainted(false);
        submitButton.addActionListener(e -> {
            if (titleField.getText().trim().isEmpty() || locationField.getText().trim().isEmpty() ||
                    descArea.getText().trim().isEmpty()) {
                JOptionPane.showMessageDialog(dialog, "Please fill all fields", "Validation Error",
                        JOptionPane.ERROR_MESSAGE);
                return;
            }

            try {
                MaintenanceRequest request = new MaintenanceRequest();
                request.setTitle(titleField.getText().trim());
                request.setLocation(locationField.getText().trim());
                request.setCategory((String) categoryCombo.getSelectedItem());
                request.setPriority((MaintenanceRequest.Priority) priorityCombo.getSelectedItem());
                request.setDescription(descArea.getText().trim());
                request.setStatus(MaintenanceRequest.Status.SUBMITTED);
                request.setRequester(currentUser);
                request.setSourceEnterprise(currentUser.getEnterprise());
                
                // Get Maintenance Company as target enterprise
                Enterprise targetEnterprise = enterpriseDAO.findByName("QuickFix Maintenance Company");
                request.setTargetEnterprise(targetEnterprise);

                requestDAO.create(request);
                
                JOptionPane.showMessageDialog(dialog,
                        "Maintenance request submitted successfully!\nIt will be reviewed by University Admin.",
                        "Success",
                        JOptionPane.INFORMATION_MESSAGE);
                dialog.dispose();
                loadRequests();
            } catch (SQLException ex) {
                JOptionPane.showMessageDialog(dialog,
                        "Error creating request: " + ex.getMessage(),
                        "Error",
                        JOptionPane.ERROR_MESSAGE);
            }
        });
        buttonPanel.add(submitButton);

        JButton cancelButton = new JButton("Cancel");
        cancelButton.setBackground(new Color(149, 165, 166));
        cancelButton.setForeground(Color.BLACK);
        cancelButton.setFocusPainted(false);
        cancelButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        cancelButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        cancelButton.addActionListener(e -> dialog.dispose());
        buttonPanel.add(cancelButton);

        gbc.gridx = 0; gbc.gridy = 5;
        gbc.gridwidth = 2;
        gbc.fill = GridBagConstraints.NONE;
        gbc.weightx = 0;
        gbc.weighty = 0;
        panel.add(buttonPanel, gbc);

        dialog.add(panel);
        dialog.setVisible(true);
    }

    private void viewRequestDetails() {
        int selectedRow = requestTable.getSelectedRow();
        if (selectedRow == -1) {
            JOptionPane.showMessageDialog(this, "Please select a request to view", "No Selection",
                    JOptionPane.WARNING_MESSAGE);
            return;
        }

        int requestId = (int) tableModel.getValueAt(selectedRow, 0);
        try {
            MaintenanceRequest request = requestDAO.read(requestId);
            if (request != null) {
                showRequestDetailsDialog(request);
            }
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this, "Error loading request details: " + ex.getMessage(),
                    "Error", JOptionPane.ERROR_MESSAGE);
        }
    }

    private void showRequestDetailsDialog(MaintenanceRequest request) {
        JDialog dialog = new JDialog(this, "Request Details - #" + request.getId(), true);
        dialog.setSize(500, 600);
        dialog.setLocationRelativeTo(this);

        JPanel panel = new JPanel();
        panel.setLayout(new BoxLayout(panel, BoxLayout.Y_AXIS));
        panel.setBorder(BorderFactory.createEmptyBorder(20, 20, 20, 20));

        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM/dd/yyyy HH:mm");

        addDetailRow(panel, "Request ID:", "#" + request.getId());
        addDetailRow(panel, "Title:", request.getTitle());
        addDetailRow(panel, "Status:", request.getStatus().getDisplayName());
        addDetailRow(panel, "Priority:", request.getPriority().getDisplayName());
        addDetailRow(panel, "Category:", request.getCategory());
        addDetailRow(panel, "Location:", request.getLocation());
        addDetailRow(panel, "Submitted:", request.getSubmissionDate().format(formatter));
        
        if (request.getReviewedBy() != null) {
            addDetailRow(panel, "Reviewed By:", request.getReviewedBy().getFullName());
        }
        
        if (request.getAssignedTo() != null) {
            addDetailRow(panel, "Assigned To:", request.getAssignedTo().getFullName());
        }
        
        if (request.getCompletionDate() != null) {
            addDetailRow(panel, "Completed:", request.getCompletionDate().format(formatter));
        }

        panel.add(Box.createVerticalStrut(10));
        JLabel descLabel = new JLabel("Description:");
        descLabel.setFont(new Font("Arial", Font.BOLD, 12));
        panel.add(descLabel);
        
        JTextArea descArea = new JTextArea(request.getDescription());
        descArea.setEditable(false);
        descArea.setLineWrap(true);
        descArea.setWrapStyleWord(true);
        JScrollPane scrollPane = new JScrollPane(descArea);
        scrollPane.setPreferredSize(new Dimension(450, 100));
        panel.add(scrollPane);

        if (request.getNotes() != null && !request.getNotes().isEmpty()) {
            panel.add(Box.createVerticalStrut(10));
            JLabel notesLabel = new JLabel("Notes:");
            notesLabel.setFont(new Font("Arial", Font.BOLD, 12));
            panel.add(notesLabel);
            
            JTextArea notesArea = new JTextArea(request.getNotes());
            notesArea.setEditable(false);
            notesArea.setLineWrap(true);
            notesArea.setWrapStyleWord(true);
            JScrollPane notesScroll = new JScrollPane(notesArea);
            notesScroll.setPreferredSize(new Dimension(450, 80));
            panel.add(notesScroll);
        }

        JButton closeButton = new JButton("Close");
        closeButton.setBackground(new Color(149, 165, 166));
        closeButton.setForeground(Color.BLACK);
        closeButton.setFocusPainted(false);
        closeButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        closeButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        closeButton.addActionListener(e -> dialog.dispose());
        JPanel buttonPanel = new JPanel();
        buttonPanel.add(closeButton);
        panel.add(Box.createVerticalStrut(10));
        panel.add(buttonPanel);

        dialog.add(new JScrollPane(panel));
        dialog.setVisible(true);
    }

    private void addDetailRow(JPanel panel, String label, String value) {
        JPanel rowPanel = new JPanel(new FlowLayout(FlowLayout.LEFT));
        JLabel labelComp = new JLabel(label);
        labelComp.setFont(new Font("Arial", Font.BOLD, 12));
        labelComp.setPreferredSize(new Dimension(120, 20));
        rowPanel.add(labelComp);
        
        JLabel valueComp = new JLabel(value);
        valueComp.setFont(new Font("Arial", Font.PLAIN, 12));
        rowPanel.add(valueComp);
        
        panel.add(rowPanel);
    }

    private void logout() {
        int choice = JOptionPane.showConfirmDialog(this,
                "Are you sure you want to logout?",
                "Logout Confirmation",
                JOptionPane.YES_NO_OPTION);
        
        if (choice == JOptionPane.YES_OPTION) {
            SwingUtilities.invokeLater(() -> {
                LoginFrame loginFrame = new LoginFrame();
                loginFrame.setVisible(true);
                dispose();
            });
        }
    }
}
