import { describe, it, expect } from 'vitest';
import { useContext } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { AuthContext, AuthProvider } from '../../src/services/AuthContext';

function AuthProbe() {
    const { token, login, logout } = useContext(AuthContext);
    return (
        <>
            <span data-testid="token">{token ?? 'none'}</span>
            <button onClick={() => login('new-token')}>login</button>
            <button onClick={logout}>logout</button>
        </>
    );
}

function renderWithProvider() {
    return render(
        <AuthProvider>
            <AuthProbe />
        </AuthProvider>
    );
}

describe('AuthProvider', () => {
    it('stores the token in context and localStorage after login', () => {
        renderWithProvider();

        fireEvent.click(screen.getByText('login'));

        expect(screen.getByTestId('token')).toHaveTextContent('new-token');
        expect(localStorage.getItem('token')).toBe('new-token');
    });

    it('removes the token from context and localStorage after logout', () => {
        localStorage.setItem('token', 'old-token');
        renderWithProvider();

        fireEvent.click(screen.getByText('logout'));

        expect(screen.getByTestId('token')).toHaveTextContent('none');
        expect(localStorage.getItem('token')).toBeNull();
    });

    it('restores the token saved in a previous session on first render', () => {
        localStorage.setItem('token', 'saved-token');

        renderWithProvider();

        expect(screen.getByTestId('token')).toHaveTextContent('saved-token');
    });
});
