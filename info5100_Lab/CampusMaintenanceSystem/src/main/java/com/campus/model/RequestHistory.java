package com.campus.model;

import java.time.LocalDateTime;
import java.util.Objects;

/**
 * RequestHistory entity for tracking status changes
 */
public class RequestHistory extends BaseEntity {
    private int requestId;
    private User changedBy;
    private String oldStatus;
    private String newStatus;
    private String comment;
    private LocalDateTime changeDate;

    public RequestHistory() {
        super();
        this.changeDate = LocalDateTime.now();
    }

    public RequestHistory(int id, int requestId, User changedBy, String oldStatus, String newStatus,
                         String comment, LocalDateTime changeDate) {
        super(id, changeDate, changeDate);
        this.requestId = requestId;
        this.changedBy = changedBy;
        this.oldStatus = oldStatus;
        this.newStatus = newStatus;
        this.comment = comment;
        this.changeDate = changeDate;
    }

    public RequestHistory(int requestId, User changedBy, String oldStatus, String newStatus, String comment) {
        super();
        this.requestId = requestId;
        this.changedBy = changedBy;
        this.oldStatus = oldStatus;
        this.newStatus = newStatus;
        this.comment = comment;
        this.changeDate = LocalDateTime.now();
    }

    // Getters and Setters
    public int getRequestId() {
        return requestId;
    }

    public void setRequestId(int requestId) {
        this.requestId = requestId;
    }

    public User getChangedBy() {
        return changedBy;
    }

    public void setChangedBy(User changedBy) {
        this.changedBy = changedBy;
    }

    public String getOldStatus() {
        return oldStatus;
    }

    public void setOldStatus(String oldStatus) {
        this.oldStatus = oldStatus;
    }

    public String getNewStatus() {
        return newStatus;
    }

    public void setNewStatus(String newStatus) {
        this.newStatus = newStatus;
    }

    public String getComment() {
        return comment;
    }

    public void setComment(String comment) {
        this.comment = comment;
    }

    public LocalDateTime getChangeDate() {
        return changeDate;
    }

    public void setChangeDate(LocalDateTime changeDate) {
        this.changeDate = changeDate;
    }

    @Override
    public String toString() {
        return "Status changed from " + oldStatus + " to " + newStatus + " by " + 
               (changedBy != null ? changedBy.getFullName() : "Unknown");
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (obj == null || getClass() != obj.getClass()) return false;
        RequestHistory that = (RequestHistory) obj;
        return id == that.id;
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
