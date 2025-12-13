package com.campus.model;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Objects;

/**
 * MaintenanceRequest entity representing work requests in the system
 * Demonstrates complex relationships and business logic
 */
public class MaintenanceRequest extends BaseEntity {
    private String title;
    private String description;
    private String location;
    private Priority priority;
    private Status status;
    private String category;
    private User requester;
    private User assignedTo;
    private User reviewedBy;
    private Enterprise sourceEnterprise;
    private Enterprise targetEnterprise;
    private BigDecimal estimatedCost;
    private BigDecimal actualCost;
    private LocalDateTime submissionDate;
    private LocalDateTime reviewDate;
    private LocalDateTime assignmentDate;
    private LocalDateTime completionDate;
    private String notes;

    public enum Priority {
        LOW("Low"),
        MEDIUM("Medium"),
        HIGH("High"),
        URGENT("Urgent");

        private final String displayName;

        Priority(String displayName) {
            this.displayName = displayName;
        }

        public String getDisplayName() {
            return displayName;
        }

        @Override
        public String toString() {
            return displayName;
        }
    }

    public enum Status {
        SUBMITTED("Submitted"),
        UNDER_REVIEW("Under Review"),
        APPROVED("Approved"),
        ASSIGNED("Assigned"),
        IN_PROGRESS("In Progress"),
        COMPLETED("Completed"),
        REJECTED("Rejected");

        private final String displayName;

        Status(String displayName) {
            this.displayName = displayName;
        }

        public String getDisplayName() {
            return displayName;
        }

        @Override
        public String toString() {
            return displayName;
        }
    }

    public MaintenanceRequest() {
        super();
        this.priority = Priority.MEDIUM;
        this.status = Status.SUBMITTED;
        this.submissionDate = LocalDateTime.now();
    }

    public MaintenanceRequest(int id, String title, String description, String location, Priority priority,
                             Status status, String category, User requester, User assignedTo, User reviewedBy,
                             Enterprise sourceEnterprise, Enterprise targetEnterprise, BigDecimal estimatedCost,
                             BigDecimal actualCost, LocalDateTime submissionDate, LocalDateTime reviewDate,
                             LocalDateTime assignmentDate, LocalDateTime completionDate, String notes,
                             LocalDateTime createdAt, LocalDateTime updatedAt) {
        super(id, createdAt, updatedAt);
        this.title = title;
        this.description = description;
        this.location = location;
        this.priority = priority;
        this.status = status;
        this.category = category;
        this.requester = requester;
        this.assignedTo = assignedTo;
        this.reviewedBy = reviewedBy;
        this.sourceEnterprise = sourceEnterprise;
        this.targetEnterprise = targetEnterprise;
        this.estimatedCost = estimatedCost;
        this.actualCost = actualCost;
        this.submissionDate = submissionDate;
        this.reviewDate = reviewDate;
        this.assignmentDate = assignmentDate;
        this.completionDate = completionDate;
        this.notes = notes;
    }

    // Business logic methods
    public boolean canBeApproved() {
        return status == Status.SUBMITTED || status == Status.UNDER_REVIEW;
    }

    public boolean canBeAssigned() {
        return status == Status.APPROVED || status == Status.ASSIGNED;
    }

    public boolean canBeCompleted() {
        return status == Status.ASSIGNED || status == Status.IN_PROGRESS;
    }

    public boolean canBeRejected() {
        return status == Status.SUBMITTED || status == Status.UNDER_REVIEW;
    }

    public boolean isCompleted() {
        return status == Status.COMPLETED;
    }

    public boolean isActive() {
        return status != Status.COMPLETED && status != Status.REJECTED;
    }

    // Getters and Setters
    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public Priority getPriority() {
        return priority;
    }

    public void setPriority(Priority priority) {
        this.priority = priority;
    }

    public Status getStatus() {
        return status;
    }

    public void setStatus(Status status) {
        this.status = status;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public User getRequester() {
        return requester;
    }

    public void setRequester(User requester) {
        this.requester = requester;
    }

    public User getAssignedTo() {
        return assignedTo;
    }

    public void setAssignedTo(User assignedTo) {
        this.assignedTo = assignedTo;
    }

    public User getReviewedBy() {
        return reviewedBy;
    }

    public void setReviewedBy(User reviewedBy) {
        this.reviewedBy = reviewedBy;
    }

    public Enterprise getSourceEnterprise() {
        return sourceEnterprise;
    }

    public void setSourceEnterprise(Enterprise sourceEnterprise) {
        this.sourceEnterprise = sourceEnterprise;
    }

    public Enterprise getTargetEnterprise() {
        return targetEnterprise;
    }

    public void setTargetEnterprise(Enterprise targetEnterprise) {
        this.targetEnterprise = targetEnterprise;
    }

    public BigDecimal getEstimatedCost() {
        return estimatedCost;
    }

    public void setEstimatedCost(BigDecimal estimatedCost) {
        this.estimatedCost = estimatedCost;
    }

    public BigDecimal getActualCost() {
        return actualCost;
    }

    public void setActualCost(BigDecimal actualCost) {
        this.actualCost = actualCost;
    }

    public LocalDateTime getSubmissionDate() {
        return submissionDate;
    }

    public void setSubmissionDate(LocalDateTime submissionDate) {
        this.submissionDate = submissionDate;
    }

    public LocalDateTime getReviewDate() {
        return reviewDate;
    }

    public void setReviewDate(LocalDateTime reviewDate) {
        this.reviewDate = reviewDate;
    }

    public LocalDateTime getAssignmentDate() {
        return assignmentDate;
    }

    public void setAssignmentDate(LocalDateTime assignmentDate) {
        this.assignmentDate = assignmentDate;
    }

    public LocalDateTime getCompletionDate() {
        return completionDate;
    }

    public void setCompletionDate(LocalDateTime completionDate) {
        this.completionDate = completionDate;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    @Override
    public String toString() {
        return "Request #" + id + ": " + title + " [" + status + "]";
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (obj == null || getClass() != obj.getClass()) return false;
        MaintenanceRequest that = (MaintenanceRequest) obj;
        return id == that.id;
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
