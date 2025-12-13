package com.campus.database.dao;

import java.sql.SQLException;
import java.util.List;

/**
 * Generic DAO interface defining CRUD operations
 * Demonstrates use of Java Generics and Interface design pattern
 */
public interface GenericDAO<T> {
    
    /**
     * Create a new entity in the database
     * @param entity The entity to create
     * @return The ID of the created entity
     * @throws SQLException if database operation fails
     */
    int create(T entity) throws SQLException;
    
    /**
     * Read an entity by its ID
     * @param id The ID of the entity
     * @return The entity if found, null otherwise
     * @throws SQLException if database operation fails
     */
    T read(int id) throws SQLException;
    
    /**
     * Update an existing entity
     * @param entity The entity with updated values
     * @return true if update was successful
     * @throws SQLException if database operation fails
     */
    boolean update(T entity) throws SQLException;
    
    /**
     * Delete an entity by its ID
     * @param id The ID of the entity to delete
     * @return true if deletion was successful
     * @throws SQLException if database operation fails
     */
    boolean delete(int id) throws SQLException;
    
    /**
     * Get all entities
     * @return List of all entities
     * @throws SQLException if database operation fails
     */
    List<T> getAll() throws SQLException;
}
