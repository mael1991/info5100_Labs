package com.campus.model;

import java.time.LocalDateTime;
import java.util.Objects;

/**
 * Enterprise entity representing organizations in the system
 * (University and Maintenance Company)
 */
public class Enterprise extends BaseEntity {
    private String name;
    private String type;
    private String address;
    private String phone;
    private String email;

    public Enterprise() {
        super();
    }

    public Enterprise(int id, String name, String type, String address, String phone, String email,
                     LocalDateTime createdAt, LocalDateTime updatedAt) {
        super(id, createdAt, updatedAt);
        this.name = name;
        this.type = type;
        this.address = address;
        this.phone = phone;
        this.email = email;
    }

    public Enterprise(String name, String type, String address, String phone, String email) {
        super();
        this.name = name;
        this.type = type;
        this.address = address;
        this.phone = phone;
        this.email = email;
    }

    // Getters and Setters
    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    @Override
    public String toString() {
        return name + " (" + type + ")";
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (obj == null || getClass() != obj.getClass()) return false;
        Enterprise that = (Enterprise) obj;
        return id == that.id && Objects.equals(name, that.name);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id, name);
    }
}
