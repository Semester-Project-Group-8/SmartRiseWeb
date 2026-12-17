import { describe, it, expect } from 'vitest';
import { useContext } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { AuthContext, AuthProvider } from '../../src/services/AuthContext';

function TestComponent() {
    const { token, login, logout } = useContext(AuthContext);
    return (
        <div>
            <p>Token: {token || 'none'}</p>
            <button onClick={() => login('new-token')}>Login</button>
            <button onClick={logout}>Logout</button>
        </div>
    );
}

describe('AuthProvider', () => {
    it('saves the token after login', () => {
        render(<AuthProvider><TestComponent /></AuthProvider>);

        fireEvent.click(screen.getByText('Login'));

        expect(screen.getByText('Token: new-token')).toBeInTheDocument();
        expect(localStorage.getItem('token')).toBe('new-token');
    });

    it('removes the token after logout', () => {
        localStorage.setItem('token', 'old-token');
        render(<AuthProvider><TestComponent /></AuthProvider>);

        fireEvent.click(screen.getByText('Logout'));

        expect(screen.getByText('Token: none')).toBeInTheDocument();
        expect(localStorage.getItem('token')).toBeNull();
    });

    it('uses the token that was saved before', () => {
        localStorage.setItem('token', 'saved-token');

        render(<AuthProvider><TestComponent /></AuthProvider>);

        expect(screen.getByText('Token: saved-token')).toBeInTheDocument();
    });
});
