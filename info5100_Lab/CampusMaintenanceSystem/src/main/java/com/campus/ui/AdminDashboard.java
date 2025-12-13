package com.campus.ui;

import com.campus.database.dao.MaintenanceRequestDAO;
import com.campus.database.dao.UserDAO;
import com.campus.model.MaintenanceRequest;
import com.campus.model.User;

import javax.swing.*;
import javax.swing.table.DefaultTableModel;
import java.awt.*;
import java.math.BigDecimal;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Admin Dashboard
 * Work Request #2: Admin reviews and assigns requests to Technician
 * Work Request #4: Admin sends final resolution to Student
 */
public class AdminDashboard extends JFrame {
    private User currentUser;
    private MaintenanceRequestDAO requestDAO;
    private UserDAO userDAO;
    private JTable requestTable;
    private DefaultTableModel tableModel;
    private JTabbedPane tabbedPane;
    private JLabel pendingCountLabel;
    private JLabel activeCountLabel;
    private JLabel completedCountLabel;

    public AdminDashboard(User user) {
        this.currentUser = user;
        this.requestDAO = new MaintenanceRequestDAO();
        this.userDAO = new UserDAO();
        initComponents();
        loadDashboard();
    }

    private void initComponents() {
        setTitle("Campus Maintenance System - University Admin Dashboard");
        setSize(1200, 700);
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setLocationRelativeTo(null);

        // Main panel
        JPanel mainPanel = new JPanel(new BorderLayout(10, 10));
        mainPanel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        // Top panel
        JPanel topPanel = new JPanel(new BorderLayout());
        topPanel.setBackground(new Color(230, 126, 34));
        topPanel.setBorder(BorderFactory.createEmptyBorder(15, 15, 15, 15));

        JLabel welcomeLabel = new JLabel("Welcome, " + currentUser.getFullName() + " (Admin)");
        welcomeLabel.setFont(new Font("Arial", Font.BOLD, 18));
        welcomeLabel.setForeground(Color.WHITE);
        topPanel.add(welcomeLabel, BorderLayout.WEST);

        JButton logoutButton = new JButton("Logout");
        logoutButton.setBackground(new Color(231, 76, 60));
        logoutButton.setForeground(Color.BLACK);
        logoutButton.setFocusPainted(false);
        logoutButton.addActionListener(e -> logout());
        topPanel.add(logoutButton, BorderLayout.EAST);

        mainPanel.add(topPanel, BorderLayout.NORTH);

        // Stats panel
        JPanel statsPanel = new JPanel(new GridLayout(1, 3, 10, 0));
        statsPanel.setBorder(BorderFactory.createEmptyBorder(10, 0, 10, 0));

        pendingCountLabel = createStatCard("Pending Review", "0", new Color(241, 196, 15));
        activeCountLabel = createStatCard("Active", "0", new Color(52, 152, 219));
        completedCountLabel = createStatCard("Completed", "0", new Color(46, 204, 113));

        statsPanel.add(pendingCountLabel);
        statsPanel.add(activeCountLabel);
        statsPanel.add(completedCountLabel);

        mainPanel.add(statsPanel, BorderLayout.CENTER);

        // Tabbed pane
        tabbedPane = new JTabbedPane();
        tabbedPane.addTab("Pending Requests", createPendingPanel());
        tabbedPane.addTab("Completed Work", createCompletedWorkPanel());
        tabbedPane.addTab("All Requests", createAllRequestsPanel());
        
        mainPanel.add(tabbedPane, BorderLayout.SOUTH);

        add(mainPanel);
    }

    private JLabel createStatCard(String title, String value, Color color) {
        JLabel card = new JLabel("<html><div style='text-align:center'>" +
                "<div style='font-size:14px;font-weight:bold'>" + title + "</div>" +
                "<div style='font-size:24px;font-weight:bold;margin-top:10px'>" + value + "</div>" +
                "</div></html>", SwingConstants.CENTER);
        card.setOpaque(true);
        card.setBackground(color);
        card.setForeground(Color.WHITE);
        card.setBorder(BorderFactory.createLineBorder(color.darker(), 2));
        card.setPreferredSize(new Dimension(200, 80));
        return card;
    }

    private JPanel createPendingPanel() {
        JPanel panel = new JPanel(new BorderLayout(5, 5));
        panel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        // Table
        String[] columns = {"ID", "Title", "Requester", "Location", "Category", "Priority", "Status", "Date"};
        tableModel = new DefaultTableModel(columns, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        requestTable = new JTable(tableModel);
        requestTable.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
        requestTable.setRowHeight(25);
        
        JScrollPane scrollPane = new JScrollPane(requestTable);
        panel.add(scrollPane, BorderLayout.CENTER);

        // Button panel
        JPanel buttonPanel = new JPanel(new FlowLayout(FlowLayout.CENTER, 10, 10));

        JButton reviewButton = new JButton("Review Request");
        reviewButton.setFont(new Font("Arial", Font.BOLD, 14));
        reviewButton.setBackground(new Color(52, 152, 219));
        reviewButton.setForeground(Color.BLACK);
        reviewButton.setFocusPainted(false);
        reviewButton.addActionListener(e -> reviewRequest());
        buttonPanel.add(reviewButton);

        JButton approveAssignButton = new JButton("✓ Approve & Assign");
        approveAssignButton.setFont(new Font("Arial", Font.BOLD, 15));
        approveAssignButton.setBackground(new Color(46, 204, 113));
        approveAssignButton.setForeground(Color.BLACK);
        approveAssignButton.setFocusPainted(false);
        approveAssignButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        approveAssignButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        approveAssignButton.addActionListener(e -> approveAndAssign());
        buttonPanel.add(approveAssignButton);

        JButton rejectButton = new JButton("✗ Reject");
        rejectButton.setFont(new Font("Arial", Font.BOLD, 14));
        rejectButton.setBackground(new Color(231, 76, 60));
        rejectButton.setForeground(Color.BLACK);
        rejectButton.setFocusPainted(false);
        rejectButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        rejectButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        rejectButton.addActionListener(e -> rejectRequest());
        buttonPanel.add(rejectButton);

        JButton refreshButton = new JButton("🔄 Refresh");
        refreshButton.setFont(new Font("Arial", Font.BOLD, 14));
        refreshButton.setBackground(new Color(52, 152, 219));
        refreshButton.setForeground(Color.BLACK);
        refreshButton.setFocusPainted(false);
        refreshButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        refreshButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        refreshButton.addActionListener(e -> loadDashboard());
        buttonPanel.add(refreshButton);

        panel.add(buttonPanel, BorderLayout.SOUTH);

        return panel;
    }

    private JPanel createCompletedWorkPanel() {
        JPanel panel = new JPanel(new BorderLayout(5, 5));
        panel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        String[] columns = {"ID", "Title", "Technician", "Completed Date", "Actual Cost", "View Work"};
        DefaultTableModel completedTableModel = new DefaultTableModel(columns, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        JTable completedTable = new JTable(completedTableModel);
        completedTable.setRowHeight(25);
        
        JScrollPane scrollPane = new JScrollPane(completedTable);
        panel.add(scrollPane, BorderLayout.CENTER);

        // Load completed requests
        SwingWorker<List<MaintenanceRequest>, Void> worker = new SwingWorker<>() {
            @Override
            protected List<MaintenanceRequest> doInBackground() throws Exception {
                return requestDAO.getRequestsByStatus(MaintenanceRequest.Status.COMPLETED);
            }

            @Override
            protected void done() {
                try {
                    List<MaintenanceRequest> requests = get();
                    DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM/dd/yyyy HH:mm");

                    for (MaintenanceRequest request : requests) {
                        String techName = request.getAssignedTo() != null ?
                                request.getAssignedTo().getFullName() : "N/A";
                        String completedDate = request.getCompletionDate() != null ?
                                request.getCompletionDate().format(formatter) : "-";
                        String cost = request.getActualCost() != null ?
                                "$" + request.getActualCost() : "-";

                        completedTableModel.addRow(new Object[]{
                                request.getId(),
                                request.getTitle(),
                                techName,
                                completedDate,
                                cost,
                                "View Details"
                        });
                    }
                } catch (Exception ex) {
                    ex.printStackTrace();
                }
            }
        };
        worker.execute();

        JPanel buttonPanel = new JPanel(new FlowLayout(FlowLayout.CENTER));
        JButton viewWorkButton = new JButton("View Work Details");
        viewWorkButton.setBackground(new Color(46, 204, 113));
        viewWorkButton.setForeground(Color.BLACK);
        viewWorkButton.addActionListener(e -> {
            int selectedRow = completedTable.getSelectedRow();
            if (selectedRow != -1) {
                int requestId = (int) completedTableModel.getValueAt(selectedRow, 0);
                viewRequestDetails(requestId);
            } else {
                JOptionPane.showMessageDialog(this,
                        "Please select a completed work request to view",
                        "No Selection",
                        JOptionPane.INFORMATION_MESSAGE);
            }
        });
        buttonPanel.add(viewWorkButton);
        
        JButton refreshButton = new JButton("Refresh");
        refreshButton.setFont(new Font("Arial", Font.BOLD, 14));
        refreshButton.setBackground(new Color(52, 152, 219));
        refreshButton.setForeground(Color.BLACK);
        refreshButton.setFocusPainted(false);
        refreshButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        refreshButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        refreshButton.addActionListener(e -> {
            completedTableModel.setRowCount(0);
            worker.execute();
        });
        buttonPanel.add(refreshButton);
        
        panel.add(buttonPanel, BorderLayout.SOUTH);

        return panel;
    }

    private JPanel createAllRequestsPanel() {
        JPanel panel = new JPanel(new BorderLayout(5, 5));
        panel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        String[] columns = {"ID", "Title", "Requester", "Assigned To", "Status", "Priority", "Submitted", "Completed"};
        DefaultTableModel allTableModel = new DefaultTableModel(columns, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        JTable allTable = new JTable(allTableModel);
        allTable.setRowHeight(25);
        
        JScrollPane scrollPane = new JScrollPane(allTable);
        panel.add(scrollPane, BorderLayout.CENTER);

        // Load all requests
        SwingWorker<List<MaintenanceRequest>, Void> worker = new SwingWorker<>() {
            @Override
            protected List<MaintenanceRequest> doInBackground() throws Exception {
                return requestDAO.getAll();
            }

            @Override
            protected void done() {
                try {
                    List<MaintenanceRequest> requests = get();
                    DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM/dd/yyyy");

                    for (MaintenanceRequest request : requests) {
                        String completedDate = request.getCompletionDate() != null ?
                                request.getCompletionDate().format(formatter) : "-";
                        String assignedTo = request.getAssignedTo() != null ?
                                request.getAssignedTo().getFullName() : "Unassigned";

                        allTableModel.addRow(new Object[]{
                                request.getId(),
                                request.getTitle(),
                                request.getRequester().getFullName(),
                                assignedTo,
                                request.getStatus().getDisplayName(),
                                request.getPriority().getDisplayName(),
                                request.getSubmissionDate().format(formatter),
                                completedDate
                        });
                    }
                } catch (Exception ex) {
                    ex.printStackTrace();
                }
            }
        };
        worker.execute();

        JPanel buttonPanel = new JPanel(new FlowLayout(FlowLayout.CENTER));
        JButton viewDetailsButton = new JButton("View Details");
        viewDetailsButton.setFont(new Font("Arial", Font.BOLD, 14));
        viewDetailsButton.setBackground(new Color(241, 196, 15));
        viewDetailsButton.setForeground(Color.BLACK);
        viewDetailsButton.setFocusPainted(false);
        viewDetailsButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        viewDetailsButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        viewDetailsButton.addActionListener(e -> {
            int selectedRow = allTable.getSelectedRow();
            if (selectedRow != -1) {
                int requestId = (int) allTableModel.getValueAt(selectedRow, 0);
                viewRequestDetails(requestId);
            }
        });
        buttonPanel.add(viewDetailsButton);
        
        panel.add(buttonPanel, BorderLayout.SOUTH);

        return panel;
    }

    private void loadDashboard() {
        SwingWorker<Void, Void> worker = new SwingWorker<>() {
            private List<MaintenanceRequest> pendingRequests;
            private int pendingCount, activeCount, completedCount;

            @Override
            protected Void doInBackground() throws Exception {
                pendingRequests = requestDAO.getPendingRequests();
                
                List<MaintenanceRequest> all = requestDAO.getAll();
                pendingCount = 0;
                activeCount = 0;
                completedCount = 0;

                for (MaintenanceRequest r : all) {
                    if (r.getStatus() == MaintenanceRequest.Status.SUBMITTED ||
                        r.getStatus() == MaintenanceRequest.Status.UNDER_REVIEW) {
                        pendingCount++;
                    } else if (r.getStatus() == MaintenanceRequest.Status.COMPLETED) {
                        completedCount++;
                    } else {
                        activeCount++;
                    }
                }
                return null;
            }

            @Override
            protected void done() {
                try {
                    // Update stats
                    updateStatCard(pendingCountLabel, "Pending Review", String.valueOf(pendingCount));
                    updateStatCard(activeCountLabel, "Active", String.valueOf(activeCount));
                    updateStatCard(completedCountLabel, "Completed", String.valueOf(completedCount));

                    // Update table
                    tableModel.setRowCount(0);
                    DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM/dd/yyyy HH:mm");

                    for (MaintenanceRequest request : pendingRequests) {
                        tableModel.addRow(new Object[]{
                                request.getId(),
                                request.getTitle(),
                                request.getRequester().getFullName(),
                                request.getLocation(),
                                request.getCategory(),
                                request.getPriority().getDisplayName(),
                                request.getStatus().getDisplayName(),
                                request.getSubmissionDate().format(formatter)
                        });
                    }
                } catch (Exception ex) {
                    JOptionPane.showMessageDialog(AdminDashboard.this,
                            "Error loading dashboard: " + ex.getMessage(),
                            "Error",
                            JOptionPane.ERROR_MESSAGE);
                }
            }
        };
        worker.execute();
    }

    private void updateStatCard(JLabel card, String title, String value) {
        card.setText("<html><div style='text-align:center'>" +
                "<div style='font-size:14px;font-weight:bold'>" + title + "</div>" +
                "<div style='font-size:24px;font-weight:bold;margin-top:10px'>" + value + "</div>" +
                "</div></html>");
    }

    private void reviewRequest() {
        int selectedRow = requestTable.getSelectedRow();
        if (selectedRow == -1) {
            JOptionPane.showMessageDialog(this, "Please select a request to review",
                    "No Selection", JOptionPane.WARNING_MESSAGE);
            return;
        }

        int requestId = (int) tableModel.getValueAt(selectedRow, 0);
        try {
            MaintenanceRequest request = requestDAO.read(requestId);
            if (request != null) {
                request.setStatus(MaintenanceRequest.Status.UNDER_REVIEW);
                request.setReviewedBy(currentUser);
                request.setReviewDate(LocalDateTime.now());
                requestDAO.update(request);

                JOptionPane.showMessageDialog(this,
                        "Request #" + requestId + " is now under review",
                        "Success",
                        JOptionPane.INFORMATION_MESSAGE);
                loadDashboard();
            }
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this,
                        "Error reviewing request: " + ex.getMessage(),
                        "Error",
                        JOptionPane.ERROR_MESSAGE);
        }
    }

    private void approveAndAssign() {
        int selectedRow = requestTable.getSelectedRow();
        if (selectedRow == -1) {
            JOptionPane.showMessageDialog(this, "Please select a request to approve",
                    "No Selection", JOptionPane.WARNING_MESSAGE);
            return;
        }

        int requestId = (int) tableModel.getValueAt(selectedRow, 0);
        
        try {
            MaintenanceRequest request = requestDAO.read(requestId);
            if (request == null) return;

            // Get all technicians
            List<User> technicians = userDAO.getUsersByRole("Maintenance Technician");
            if (technicians.isEmpty()) {
                JOptionPane.showMessageDialog(this,
                        "No technicians available",
                        "Error",
                        JOptionPane.ERROR_MESSAGE);
                return;
            }

            // Show assignment dialog
            JDialog dialog = new JDialog(this, "Approve & Assign Request", true);
            dialog.setSize(400, 300);
            dialog.setLocationRelativeTo(this);
            dialog.setLayout(new BorderLayout(10, 10));

            JPanel contentPanel = new JPanel(new GridBagLayout());
            contentPanel.setBorder(BorderFactory.createEmptyBorder(20, 20, 20, 20));
            GridBagConstraints gbc = new GridBagConstraints();
            gbc.insets = new Insets(5, 5, 5, 5);
            gbc.fill = GridBagConstraints.HORIZONTAL;

            gbc.gridx = 0; gbc.gridy = 0;
            contentPanel.add(new JLabel("Assign to Technician:"), gbc);
            
            JComboBox<User> techCombo = new JComboBox<>(technicians.toArray(new User[0]));
            gbc.gridx = 1;
            contentPanel.add(techCombo, gbc);

            gbc.gridx = 0; gbc.gridy = 1;
            contentPanel.add(new JLabel("Estimated Cost ($):"), gbc);
            
            JTextField costField = new JTextField("0.00");
            gbc.gridx = 1;
            contentPanel.add(costField, gbc);

            gbc.gridx = 0; gbc.gridy = 2;
            contentPanel.add(new JLabel("Notes:"), gbc);
            
            JTextArea notesArea = new JTextArea(5, 20);
            notesArea.setLineWrap(true);
            notesArea.setWrapStyleWord(true);
            JScrollPane notesScroll = new JScrollPane(notesArea);
            gbc.gridx = 0; gbc.gridy = 3;
            gbc.gridwidth = 2;
            gbc.weighty = 1.0;
            gbc.fill = GridBagConstraints.BOTH;
            contentPanel.add(notesScroll, gbc);

            dialog.add(contentPanel, BorderLayout.CENTER);

            JPanel buttonPanel = new JPanel(new FlowLayout(FlowLayout.CENTER));
            JButton assignButton = new JButton("Approve & Assign");
            assignButton.setBackground(new Color(46, 204, 113));
            assignButton.setForeground(Color.BLACK);
            assignButton.setFocusPainted(false);
            assignButton.addActionListener(e -> {
                try {
                    User selectedTech = (User) techCombo.getSelectedItem();
                    BigDecimal estimatedCost = new BigDecimal(costField.getText());

                    request.setStatus(MaintenanceRequest.Status.ASSIGNED);
                    request.setAssignedTo(selectedTech);
                    request.setReviewedBy(currentUser);
                    request.setReviewDate(LocalDateTime.now());
                    request.setAssignmentDate(LocalDateTime.now());
                    request.setEstimatedCost(estimatedCost);
                    request.setNotes(notesArea.getText());

                    requestDAO.update(request);

                    JOptionPane.showMessageDialog(dialog,
                            "Request approved and assigned to " + selectedTech.getFullName(),
                            "Success",
                            JOptionPane.INFORMATION_MESSAGE);
                    dialog.dispose();
                    loadDashboard();
                } catch (Exception ex) {
                    JOptionPane.showMessageDialog(dialog,
                            "Error: " + ex.getMessage(),
                            "Error",
                            JOptionPane.ERROR_MESSAGE);
                }
            });
            buttonPanel.add(assignButton);

            JButton cancelButton = new JButton("Cancel");
            cancelButton.setBackground(new Color(149, 165, 166));
            cancelButton.setForeground(Color.BLACK);
            cancelButton.setFocusPainted(false);
            cancelButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
            cancelButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
            cancelButton.addActionListener(e -> dialog.dispose());
            buttonPanel.add(cancelButton);

            dialog.add(buttonPanel, BorderLayout.SOUTH);
            dialog.setVisible(true);

        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this,
                    "Error: " + ex.getMessage(),
                    "Error",
                    JOptionPane.ERROR_MESSAGE);
        }
    }

    private void rejectRequest() {
        int selectedRow = requestTable.getSelectedRow();
        if (selectedRow == -1) {
            JOptionPane.showMessageDialog(this, "Please select a request to reject",
                    "No Selection", JOptionPane.WARNING_MESSAGE);
            return;
        }

        String reason = JOptionPane.showInputDialog(this,
                "Enter rejection reason:",
                "Reject Request",
                JOptionPane.QUESTION_MESSAGE);

        if (reason != null && !reason.trim().isEmpty()) {
            int requestId = (int) tableModel.getValueAt(selectedRow, 0);
            try {
                MaintenanceRequest request = requestDAO.read(requestId);
                if (request != null) {
                    request.setStatus(MaintenanceRequest.Status.REJECTED);
                    request.setReviewedBy(currentUser);
                    request.setReviewDate(LocalDateTime.now());
                    request.setNotes("Rejected: " + reason);
                    requestDAO.update(request);

                    JOptionPane.showMessageDialog(this,
                            "Request #" + requestId + " has been rejected",
                            "Success",
                            JOptionPane.INFORMATION_MESSAGE);
                    loadDashboard();
                }
            } catch (SQLException ex) {
                JOptionPane.showMessageDialog(this,
                        "Error rejecting request: " + ex.getMessage(),
                        "Error",
                        JOptionPane.ERROR_MESSAGE);
            }
        }
    }

    private void viewRequestDetails(int requestId) {
        try {
            MaintenanceRequest request = requestDAO.read(requestId);
            if (request != null) {
                showRequestDetailsDialog(request);
            }
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this,
                    "Error loading request details: " + ex.getMessage(),
                    "Error",
                    JOptionPane.ERROR_MESSAGE);
        }
    }

    private void showRequestDetailsDialog(MaintenanceRequest request) {
        JDialog dialog = new JDialog(this, "Request Details - #" + request.getId(), true);
        dialog.setSize(550, 650);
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
        addDetailRow(panel, "Requester:", request.getRequester().getFullName());
        addDetailRow(panel, "Submitted:", request.getSubmissionDate().format(formatter));
        
        if (request.getReviewedBy() != null) {
            addDetailRow(panel, "Reviewed By:", request.getReviewedBy().getFullName());
        }
        
        if (request.getAssignedTo() != null) {
            addDetailRow(panel, "Assigned To:", request.getAssignedTo().getFullName());
        }
        
        if (request.getEstimatedCost() != null) {
            addDetailRow(panel, "Estimated Cost:", "$" + request.getEstimatedCost());
        }
        
        if (request.getActualCost() != null) {
            addDetailRow(panel, "Actual Cost:", "$" + request.getActualCost());
        }
        
        if (request.getCompletionDate() != null) {
            addDetailRow(panel, "Completed On:", request.getCompletionDate().format(formatter));
        }

        panel.add(Box.createVerticalStrut(10));
        JLabel descLabel = new JLabel("Description:");
        descLabel.setFont(new Font("Arial", Font.BOLD, 12));
        panel.add(descLabel);
        
        JTextArea descArea = new JTextArea(request.getDescription());
        descArea.setEditable(false);
        descArea.setLineWrap(true);
        descArea.setWrapStyleWord(true);
        JScrollPane descScroll = new JScrollPane(descArea);
        descScroll.setPreferredSize(new Dimension(500, 100));
        panel.add(descScroll);

        // Show technician's work report for completed requests
        if (request.getStatus() == MaintenanceRequest.Status.COMPLETED && 
            request.getNotes() != null && !request.getNotes().isEmpty()) {
            panel.add(Box.createVerticalStrut(15));
            
            JPanel workReportPanel = new JPanel();
            workReportPanel.setLayout(new BoxLayout(workReportPanel, BoxLayout.Y_AXIS));
            workReportPanel.setBorder(BorderFactory.createTitledBorder(
                BorderFactory.createLineBorder(new Color(46, 204, 113), 2),
                "Technician Work Report"));
            workReportPanel.setBackground(new Color(236, 255, 245));
            
            JLabel workLabel = new JLabel("Work Completed by: " + 
                (request.getAssignedTo() != null ? request.getAssignedTo().getFullName() : "N/A"));
            workLabel.setFont(new Font("Arial", Font.BOLD, 13));
            workLabel.setBorder(BorderFactory.createEmptyBorder(5, 10, 5, 10));
            workReportPanel.add(workLabel);
            
            JTextArea notesArea = new JTextArea(request.getNotes());
            notesArea.setEditable(false);
            notesArea.setLineWrap(true);
            notesArea.setWrapStyleWord(true);
            notesArea.setBackground(Color.WHITE);
            notesArea.setBorder(BorderFactory.createEmptyBorder(5, 5, 5, 5));
            JScrollPane notesScroll = new JScrollPane(notesArea);
            notesScroll.setPreferredSize(new Dimension(500, 100));
            workReportPanel.add(notesScroll);
            
            panel.add(workReportPanel);
        } else if (request.getNotes() != null && !request.getNotes().isEmpty()) {
            panel.add(Box.createVerticalStrut(10));
            JLabel notesLabel = new JLabel("Admin Notes:");
            notesLabel.setFont(new Font("Arial", Font.BOLD, 12));
            panel.add(notesLabel);
            
            JTextArea notesArea = new JTextArea(request.getNotes());
            notesArea.setEditable(false);
            notesArea.setLineWrap(true);
            notesArea.setWrapStyleWord(true);
            JScrollPane notesScroll = new JScrollPane(notesArea);
            notesScroll.setPreferredSize(new Dimension(500, 80));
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
