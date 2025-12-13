package com.campus.model;

import java.time.LocalDateTime;
import java.util.Objects;

/**
 * Role entity representing user roles in the system
 */
public class Role extends BaseEntity {
    private String roleName;
    private RoleType roleType;
    private String description;

    public enum RoleType {
        ADMIN, NORMAL
    }

    public Role() {
        super();
    }

    public Role(int id, String roleName, RoleType roleType, String description, LocalDateTime createdAt) {
        super(id, createdAt, createdAt);
        this.roleName = roleName;
        this.roleType = roleType;
        this.description = description;
    }

    public Role(String roleName, RoleType roleType, String description) {
        super();
        this.roleName = roleName;
        this.roleType = roleType;
        this.description = description;
    }

    // Getters and Setters
    public String getRoleName() {
        return roleName;
    }

    public void setRoleName(String roleName) {
        this.roleName = roleName;
    }

    public RoleType getRoleType() {
        return roleType;
    }

    public void setRoleType(RoleType roleType) {
        this.roleType = roleType;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public boolean isAdmin() {
        return roleType == RoleType.ADMIN;
    }

    @Override
    public String toString() {
        return roleName;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (obj == null || getClass() != obj.getClass()) return false;
        Role role = (Role) obj;
        return id == role.id && Objects.equals(roleName, role.roleName);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id, roleName);
    }
}
