package com.campus.util;

import org.mindrot.jbcrypt.BCrypt;

/**
 * Utility to hash passwords for database initialization
 */
public class PasswordHasher {
    public static void main(String[] args) {
        String password = "password123";
        
        // Generate hash
        String hash = BCrypt.hashpw(password, BCrypt.gensalt(10));
        System.out.println("Password: " + password);
        System.out.println("Hash: " + hash);
        
        // Verify it works
        boolean matches = BCrypt.checkpw(password, hash);
        System.out.println("Verification: " + matches);
        
        // Test with the existing hash
        String existingHash = "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi";
        boolean existingMatches = BCrypt.checkpw(password, existingHash);
        System.out.println("\nTesting existing hash: " + existingMatches);
    }
}
