package com.campus.ui;

import com.campus.database.dao.MaintenanceRequestDAO;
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
 * Technician Dashboard
 * Work Request #3: Technician completes job and updates status back to Admin
 */
public class TechnicianDashboard extends JFrame {
    private User currentUser;
    private MaintenanceRequestDAO requestDAO;
    private JTable assignedTable;
    private DefaultTableModel assignedTableModel;
    private JTable completedTable;
    private DefaultTableModel completedTableModel;
    private JLabel assignedCountLabel;
    private JLabel inProgressCountLabel;
    private JLabel completedCountLabel;

    public TechnicianDashboard(User user) {
        this.currentUser = user;
        this.requestDAO = new MaintenanceRequestDAO();
        initComponents();
        loadDashboard();
    }

    private void initComponents() {
        setTitle("Campus Maintenance System - Maintenance Technician Dashboard");
        setSize(1100, 650);
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setLocationRelativeTo(null);

        // Main panel
        JPanel mainPanel = new JPanel(new BorderLayout(10, 10));
        mainPanel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        // Top panel
        JPanel topPanel = new JPanel(new BorderLayout());
        topPanel.setBackground(new Color(155, 89, 182));
        topPanel.setBorder(BorderFactory.createEmptyBorder(15, 15, 15, 15));

        JLabel welcomeLabel = new JLabel("Welcome, " + currentUser.getFullName() + " (Technician)");
        welcomeLabel.setFont(new Font("Arial", Font.BOLD, 18));
        welcomeLabel.setForeground(Color.WHITE);
        topPanel.add(welcomeLabel, BorderLayout.WEST);

        JPanel topRightPanel = new JPanel(new FlowLayout(FlowLayout.RIGHT));
        topRightPanel.setOpaque(false);
        
        JLabel enterpriseLabel = new JLabel("Enterprise: " + currentUser.getEnterprise().getName());
        enterpriseLabel.setForeground(Color.WHITE);
        enterpriseLabel.setFont(new Font("Arial", Font.PLAIN, 12));
        topRightPanel.add(enterpriseLabel);
        
        JButton logoutButton = new JButton("Logout");
        logoutButton.setBackground(new Color(231, 76, 60));
        logoutButton.setForeground(Color.BLACK);
        logoutButton.setFocusPainted(false);
        logoutButton.addActionListener(e -> logout());
        topRightPanel.add(logoutButton);
        
        topPanel.add(topRightPanel, BorderLayout.EAST);

        mainPanel.add(topPanel, BorderLayout.NORTH);

        // Stats panel
        JPanel statsPanel = new JPanel(new GridLayout(1, 3, 10, 0));
        statsPanel.setBorder(BorderFactory.createEmptyBorder(10, 0, 10, 0));

        assignedCountLabel = createStatCard("Assigned", "0", new Color(241, 196, 15));
        inProgressCountLabel = createStatCard("In Progress", "0", new Color(52, 152, 219));
        completedCountLabel = createStatCard("Completed", "0", new Color(46, 204, 113));

        statsPanel.add(assignedCountLabel);
        statsPanel.add(inProgressCountLabel);
        statsPanel.add(completedCountLabel);

        mainPanel.add(statsPanel, BorderLayout.CENTER);

        // Tabbed pane
        JTabbedPane tabbedPane = new JTabbedPane();
        tabbedPane.addTab("My Assigned Work", createAssignedPanel());
        tabbedPane.addTab("Completed Work", createCompletedPanel());
        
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

    private JPanel createAssignedPanel() {
        JPanel panel = new JPanel(new BorderLayout(5, 5));
        panel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        // Table
        String[] columns = {"ID", "Title", "Location", "Category", "Priority", "Status", "Assigned Date"};
        assignedTableModel = new DefaultTableModel(columns, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        assignedTable = new JTable(assignedTableModel);
        assignedTable.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
        assignedTable.setRowHeight(25);
        
        JScrollPane scrollPane = new JScrollPane(assignedTable);
        panel.add(scrollPane, BorderLayout.CENTER);

        // Button panel
        JPanel buttonPanel = new JPanel(new FlowLayout(FlowLayout.CENTER, 10, 10));

        JButton startWorkButton = new JButton("Start Work");
        startWorkButton.setFont(new Font("Arial", Font.BOLD, 14));
        startWorkButton.setBackground(new Color(52, 152, 219));
        startWorkButton.setForeground(Color.BLACK);
        startWorkButton.setFocusPainted(false);
        startWorkButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        startWorkButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        startWorkButton.addActionListener(e -> startWork());
        buttonPanel.add(startWorkButton);

        JButton completeButton = new JButton("Complete Job");
        completeButton.setFont(new Font("Arial", Font.BOLD, 14));
        completeButton.setBackground(new Color(46, 204, 113));
        completeButton.setForeground(Color.BLACK);
        completeButton.setFocusPainted(false);
        completeButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        completeButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        completeButton.addActionListener(e -> completeJob());
        buttonPanel.add(completeButton);

        JButton viewDetailsButton = new JButton("View Details");
        viewDetailsButton.setFont(new Font("Arial", Font.BOLD, 14));
        viewDetailsButton.setBackground(new Color(241, 196, 15));
        viewDetailsButton.setForeground(Color.BLACK);
        viewDetailsButton.setFocusPainted(false);
        viewDetailsButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        viewDetailsButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        viewDetailsButton.addActionListener(e -> viewRequestDetails());
        buttonPanel.add(viewDetailsButton);

        JButton refreshButton = new JButton("Refresh");
        refreshButton.setFont(new Font("Arial", Font.BOLD, 14));
        refreshButton.setBackground(new Color(149, 165, 166));
        refreshButton.setForeground(Color.BLACK);
        refreshButton.setFocusPainted(false);
        refreshButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        refreshButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        refreshButton.addActionListener(e -> loadDashboard());
        buttonPanel.add(refreshButton);

        panel.add(buttonPanel, BorderLayout.SOUTH);

        return panel;
    }

    private JPanel createCompletedPanel() {
        JPanel panel = new JPanel(new BorderLayout(5, 5));
        panel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        String[] columns = {"ID", "Title", "Location", "Category", "Completed Date", "Actual Cost"};
        completedTableModel = new DefaultTableModel(columns, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        completedTable = new JTable(completedTableModel);
        completedTable.setRowHeight(25);
        
        JScrollPane scrollPane = new JScrollPane(completedTable);
        panel.add(scrollPane, BorderLayout.CENTER);

        JPanel buttonPanel = new JPanel(new FlowLayout(FlowLayout.CENTER));
        JButton viewButton = new JButton("View Details");
        viewButton.setFont(new Font("Arial", Font.BOLD, 14));
        viewButton.setBackground(new Color(241, 196, 15));
        viewButton.setForeground(Color.BLACK);
        viewButton.setFocusPainted(false);
        viewButton.setCursor(new Cursor(Cursor.HAND_CURSOR));
        viewButton.setBorder(BorderFactory.createEmptyBorder(10, 20, 10, 20));
        viewButton.addActionListener(e -> {
            int selectedRow = completedTable.getSelectedRow();
            if (selectedRow != -1) {
                int requestId = (int) completedTableModel.getValueAt(selectedRow, 0);
                viewCompletedRequestDetails(requestId);
            }
        });
        buttonPanel.add(viewButton);
        
        panel.add(buttonPanel, BorderLayout.SOUTH);

        return panel;
    }

    private void loadDashboard() {
        SwingWorker<Void, Void> worker = new SwingWorker<>() {
            private List<MaintenanceRequest> assignedRequests;
            private List<MaintenanceRequest> completedRequests;
            private int assignedCount, inProgressCount, completedCount;

            @Override
            protected Void doInBackground() throws Exception {
                assignedRequests = requestDAO.getRequestsByAssignee(currentUser.getId());
                
                assignedCount = 0;
                inProgressCount = 0;
                completedCount = 0;
                completedRequests = new java.util.ArrayList<>();

                for (MaintenanceRequest r : assignedRequests) {
                    if (r.getStatus() == MaintenanceRequest.Status.ASSIGNED) {
                        assignedCount++;
                    } else if (r.getStatus() == MaintenanceRequest.Status.IN_PROGRESS) {
                        inProgressCount++;
                    } else if (r.getStatus() == MaintenanceRequest.Status.COMPLETED) {
                        completedCount++;
                        completedRequests.add(r);
                    }
                }
                
                return null;
            }

            @Override
            protected void done() {
                try {
                    // Update stats
                    updateStatCard(assignedCountLabel, "Assigned", String.valueOf(assignedCount));
                    updateStatCard(inProgressCountLabel, "In Progress", String.valueOf(inProgressCount));
                    updateStatCard(completedCountLabel, "Completed", String.valueOf(completedCount));

                    // Update assigned table
                    assignedTableModel.setRowCount(0);
                    DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM/dd/yyyy HH:mm");

                    for (MaintenanceRequest request : assignedRequests) {
                        if (request.getStatus() != MaintenanceRequest.Status.COMPLETED) {
                            String assignDate = request.getAssignmentDate() != null ?
                                    request.getAssignmentDate().format(formatter) : "-";
                            
                            assignedTableModel.addRow(new Object[]{
                                    request.getId(),
                                    request.getTitle(),
                                    request.getLocation(),
                                    request.getCategory(),
                                    request.getPriority().getDisplayName(),
                                    request.getStatus().getDisplayName(),
                                    assignDate
                            });
                        }
                    }

                    // Update completed table
                    completedTableModel.setRowCount(0);
                    for (MaintenanceRequest request : completedRequests) {
                        String completedDate = request.getCompletionDate() != null ?
                                request.getCompletionDate().format(formatter) : "-";
                        String cost = request.getActualCost() != null ?
                                "$" + request.getActualCost() : "$0.00";
                        
                        completedTableModel.addRow(new Object[]{
                                request.getId(),
                                request.getTitle(),
                                request.getLocation(),
                                request.getCategory(),
                                completedDate,
                                cost
                        });
                    }
                } catch (Exception ex) {
                    JOptionPane.showMessageDialog(TechnicianDashboard.this,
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

    private void startWork() {
        int selectedRow = assignedTable.getSelectedRow();
        if (selectedRow == -1) {
            JOptionPane.showMessageDialog(this, "Please select a request to start work on",
                    "No Selection", JOptionPane.WARNING_MESSAGE);
            return;
        }

        int requestId = (int) assignedTableModel.getValueAt(selectedRow, 0);
        try {
            MaintenanceRequest request = requestDAO.read(requestId);
            if (request != null && request.getStatus() == MaintenanceRequest.Status.ASSIGNED) {
                request.setStatus(MaintenanceRequest.Status.IN_PROGRESS);
                requestDAO.update(request);

                JOptionPane.showMessageDialog(this,
                        "Work started on request #" + requestId,
                        "Success",
                        JOptionPane.INFORMATION_MESSAGE);
                loadDashboard();
            } else {
                JOptionPane.showMessageDialog(this,
                        "This request cannot be started (current status: " + 
                        (request != null ? request.getStatus().getDisplayName() : "unknown") + ")",
                        "Invalid Status",
                        JOptionPane.WARNING_MESSAGE);
            }
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this,
                    "Error starting work: " + ex.getMessage(),
                    "Error",
                    JOptionPane.ERROR_MESSAGE);
        }
    }

    private void completeJob() {
        int selectedRow = assignedTable.getSelectedRow();
        if (selectedRow == -1) {
            JOptionPane.showMessageDialog(this, "Please select a request to complete",
                    "No Selection", JOptionPane.WARNING_MESSAGE);
            return;
        }

        int requestId = (int) assignedTableModel.getValueAt(selectedRow, 0);
        
        try {
            MaintenanceRequest request = requestDAO.read(requestId);
            if (request == null) return;

            if (!request.canBeCompleted()) {
                JOptionPane.showMessageDialog(this,
                        "This request cannot be completed (current status: " + 
                        request.getStatus().getDisplayName() + ")",
                        "Invalid Status",
                        JOptionPane.WARNING_MESSAGE);
                return;
            }

            // Show completion dialog
            JDialog dialog = new JDialog(this, "Complete Job - Request #" + requestId, true);
            dialog.setSize(450, 350);
            dialog.setLocationRelativeTo(this);
            dialog.setLayout(new BorderLayout(10, 10));

            JPanel contentPanel = new JPanel(new GridBagLayout());
            contentPanel.setBorder(BorderFactory.createEmptyBorder(20, 20, 20, 20));
            GridBagConstraints gbc = new GridBagConstraints();
            gbc.insets = new Insets(5, 5, 5, 5);
            gbc.fill = GridBagConstraints.HORIZONTAL;

            gbc.gridx = 0; gbc.gridy = 0;
            contentPanel.add(new JLabel("Actual Cost ($):"), gbc);
            
            JTextField costField = new JTextField(
                    request.getEstimatedCost() != null ? request.getEstimatedCost().toString() : "0.00");
            gbc.gridx = 1;
            contentPanel.add(costField, gbc);

            gbc.gridx = 0; gbc.gridy = 1;
            gbc.anchor = GridBagConstraints.NORTH;
            contentPanel.add(new JLabel("Work Notes:"), gbc);
            
            JTextArea notesArea = new JTextArea(8, 30);
            notesArea.setLineWrap(true);
            notesArea.setWrapStyleWord(true);
            if (request.getNotes() != null) {
                notesArea.setText(request.getNotes() + "\n\n");
            }
            JScrollPane notesScroll = new JScrollPane(notesArea);
            gbc.gridx = 0; gbc.gridy = 2;
            gbc.gridwidth = 2;
            gbc.weighty = 1.0;
            gbc.fill = GridBagConstraints.BOTH;
            contentPanel.add(notesScroll, gbc);

            dialog.add(contentPanel, BorderLayout.CENTER);

            JPanel buttonPanel = new JPanel(new FlowLayout(FlowLayout.CENTER));
            JButton completeButton = new JButton("Complete Job");
            completeButton.setBackground(new Color(46, 204, 113));
            completeButton.setForeground(Color.BLACK);
            completeButton.setFocusPainted(false);
            completeButton.addActionListener(e -> {
                try {
                    BigDecimal actualCost = new BigDecimal(costField.getText());
                    String workNotes = notesArea.getText().trim();

                    if (workNotes.isEmpty()) {
                        JOptionPane.showMessageDialog(dialog,
                                "Please enter work notes describing what was done",
                                "Validation Error",
                                JOptionPane.ERROR_MESSAGE);
                        return;
                    }

                    request.setStatus(MaintenanceRequest.Status.COMPLETED);
                    request.setCompletionDate(LocalDateTime.now());
                    request.setActualCost(actualCost);
                    request.setNotes(workNotes);

                    requestDAO.update(request);

                    JOptionPane.showMessageDialog(dialog,
                            "Job completed successfully!\nAdmin will be notified.",
                            "Success",
                            JOptionPane.INFORMATION_MESSAGE);
                    dialog.dispose();
                    loadDashboard();
                } catch (NumberFormatException ex) {
                    JOptionPane.showMessageDialog(dialog,
                            "Please enter a valid cost amount",
                            "Invalid Input",
                            JOptionPane.ERROR_MESSAGE);
                } catch (SQLException ex) {
                    JOptionPane.showMessageDialog(dialog,
                            "Error completing job: " + ex.getMessage(),
                            "Error",
                            JOptionPane.ERROR_MESSAGE);
                }
            });
            buttonPanel.add(completeButton);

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

    private void viewRequestDetails() {
        int selectedRow = assignedTable.getSelectedRow();
        if (selectedRow == -1) {
            JOptionPane.showMessageDialog(this, "Please select a request to view",
                    "No Selection", JOptionPane.WARNING_MESSAGE);
            return;
        }

        int requestId = (int) assignedTableModel.getValueAt(selectedRow, 0);
        viewCompletedRequestDetails(requestId);
    }

    private void viewCompletedRequestDetails(int requestId) {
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
        addDetailRow(panel, "Assigned:", request.getAssignmentDate() != null ?
                request.getAssignmentDate().format(formatter) : "-");
        
        if (request.getEstimatedCost() != null) {
            addDetailRow(panel, "Estimated Cost:", "$" + request.getEstimatedCost());
        }
        
        if (request.getActualCost() != null) {
            addDetailRow(panel, "Actual Cost:", "$" + request.getActualCost());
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
        JScrollPane descScroll = new JScrollPane(descArea);
        descScroll.setPreferredSize(new Dimension(500, 100));
        panel.add(descScroll);

        if (request.getNotes() != null && !request.getNotes().isEmpty()) {
            panel.add(Box.createVerticalStrut(10));
            JLabel notesLabel = new JLabel("Work Notes:");
            notesLabel.setFont(new Font("Arial", Font.BOLD, 12));
            panel.add(notesLabel);
            
            JTextArea notesArea = new JTextArea(request.getNotes());
            notesArea.setEditable(false);
            notesArea.setLineWrap(true);
            notesArea.setWrapStyleWord(true);
            JScrollPane notesScroll = new JScrollPane(notesArea);
            notesScroll.setPreferredSize(new Dimension(500, 100));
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
        labelComp.setPreferredSize(new Dimension(130, 20));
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
