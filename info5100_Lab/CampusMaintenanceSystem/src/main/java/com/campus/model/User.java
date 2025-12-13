package com.campus.model;

import java.time.LocalDateTime;
import java.util.Objects;

/**
 * User entity representing system users
 * Demonstrates composition (has-a relationship with Role and Enterprise)
 */
public class User extends BaseEntity {
    private String username;
    private String password;
    private String fullName;
    private String email;
    private String phone;
    private Role role;
    private Enterprise enterprise;
    private boolean isActive;

    public User() {
        super();
        this.isActive = true;
    }

    public User(int id, String username, String password, String fullName, String email, String phone,
                Role role, Enterprise enterprise, boolean isActive, LocalDateTime createdAt, LocalDateTime updatedAt) {
        super(id, createdAt, updatedAt);
        this.username = username;
        this.password = password;
        this.fullName = fullName;
        this.email = email;
        this.phone = phone;
        this.role = role;
        this.enterprise = enterprise;
        this.isActive = isActive;
    }

    public User(String username, String password, String fullName, String email, String phone,
                Role role, Enterprise enterprise) {
        super();
        this.username = username;
        this.password = password;
        this.fullName = fullName;
        this.email = email;
        this.phone = phone;
        this.role = role;
        this.enterprise = enterprise;
        this.isActive = true;
    }

    // Getters and Setters
    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public Enterprise getEnterprise() {
        return enterprise;
    }

    public void setEnterprise(Enterprise enterprise) {
        this.enterprise = enterprise;
    }

    public boolean isActive() {
        return isActive;
    }

    public void setActive(boolean active) {
        isActive = active;
    }

    public boolean isAdmin() {
        return role != null && role.isAdmin();
    }

    @Override
    public String toString() {
        return fullName + " (" + username + ")";
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (obj == null || getClass() != obj.getClass()) return false;
        User user = (User) obj;
        return id == user.id && Objects.equals(username, user.username);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id, username);
    }
}
