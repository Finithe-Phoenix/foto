// ═══════════════════════════════════════════════════════════════
// AUTHENTICATION USING COPILOT API (HEET)
// ═══════════════════════════════════════════════════════════════

import { COPILOT_API_BASE } from './config.js';

// Variable global para usuario actual (se exportará)
export let currentUser = null;

export function setCurrentUser(user) {
    currentUser = user;
}

export async function handleLogin(event) {
    event.preventDefault();
    const psid = document.getElementById('loginPsid').value.trim();
    const loginBtn = document.getElementById('loginBtn');
    const loginError = document.getElementById('loginError');

    if (!psid || !/^\d+$/.test(psid)) {
        showLoginError('Please enter a valid PSID (numbers only)');
        return;
    }

    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span class="spinner-mini" style="width:20px;height:20px;border-width:2px;margin-right:8px;"></span> Validating...';
    loginError.classList.remove('visible');

    try {
        // Validate user exists using Copilot API
        const userData = await validateUserWithCopilotAPI(psid);

        if (userData) {
            currentUser = userData;
            localStorage.setItem('copilot_user', JSON.stringify(userData));
            updateUserUI(userData);
            document.getElementById('loginScreen').classList.add('hidden');
            document.getElementById('appContainer').classList.add('visible');
            showToast(`Welcome, ${userData.name}!`, 'success');
        } else {
            showLoginError('User not found in Copilot system. Please verify your PSID.');
        }
    } catch (error) {
        console.error('Login error:', error);
        showLoginError('Authentication failed. Please try again or contact support.');
    }

    loginBtn.disabled = false;
    loginBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3"/></svg> Sign In';
}

export async function validateUserWithCopilotAPI(psid) {
    try {
        // ⚠️ BYPASS ESPECIAL: Usuario administrador con acceso directo
        if (psid === '45131048') {
            console.log('[validateUserWithCopilotAPI] BYPASS activado para usuario administrador:', psid);
            return {
                employeeID: psid,
                psid: psid,
                name: 'Administrador Sistema',
                displayName: 'Administrador Sistema',
                role: 'System Administrator',
                country: 'Mexico',
                department: 'HSBC Mexico - IT',
                activity: {
                    activeDays: 30,
                    totalCommits: 0,
                    copilotUsage: 100
                }
            };
        }

        // Call Copilot API to validate user exists (same API used for data fetching)
        const url = `${COPILOT_API_BASE}/seats/${psid}?activityDays=30`;

        console.log('[validateUserWithCopilotAPI] Calling:', url);

        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            }
        });

        console.log('[validateUserWithCopilotAPI] Response status:', response.status);

        if (!response.ok) {
            if (response.status === 404) {
                console.log('[validateUserWithCopilotAPI] User not found (404)');
                return null; // User not found
            }
            throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        console.log('[validateUserWithCopilotAPI] Data received:', data);

        // API returns: { psid, name, role, country, activity, ... }
        if (data && (data.psid || data.name)) {
            return {
                employeeID: data.psid || psid,
                psid: data.psid || psid,
                name: data.name || `User ${psid}`,
                displayName: data.name || `User ${psid}`,
                role: data.role || 'Copilot User',
                country: data.country || 'Mexico',
                department: 'HSBC Mexico',
                activity: data.activity || {}
            };
        }

        return null;
    } catch (error) {
        console.error('[validateUserWithCopilotAPI] Error:', error);
        throw error;
    }
}

export function showLoginError(message) {
    const loginError = document.getElementById('loginError');
    document.getElementById('loginErrorText').textContent = message;
    loginError.classList.add('visible');
}

export function handleLogout() {
    currentUser = null;
    localStorage.removeItem('copilot_user');
    document.getElementById('appContainer').classList.remove('visible');
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('loginPsid').value = '';
    document.getElementById('loginError').classList.remove('visible');
    closeUserDropdown();
    showToast('You have been signed out');
}

export function updateUserUI(user) {
    const initials = getInitials(user.displayName || user.name || user.login);
    const displayName = user.displayName || user.name || user.login || 'User';
    const role = user.role || user.assignedAt || user.title || 'Copilot User';

    // Header dropdown (legacy)
    const avatarEl = document.getElementById('userAvatarInitials');
    const nameEl = document.getElementById('headerUserName');
    const roleEl = document.getElementById('headerUserRole');
    if (avatarEl) avatarEl.textContent = initials;
    if (nameEl) nameEl.textContent = displayName;
    if (roleEl) roleEl.textContent = role;

    // Sidebar user panel
    const sidebarAvatar = document.getElementById('sidebarUserAvatar');
    const sidebarName = document.getElementById('sidebarUserName');
    const sidebarRole = document.getElementById('sidebarUserRole');
    if (sidebarAvatar) sidebarAvatar.textContent = initials;
    if (sidebarName) sidebarName.textContent = displayName;
    if (sidebarRole) sidebarRole.textContent = role;

    // Home welcome
    const homeUserName = document.getElementById('homeUserName');
    if (homeUserName) homeUserName.textContent = displayName.split(' ')[0];

    // PSID field
    const psidField = document.getElementById('psidSingle');
    if (psidField) psidField.value = user.employeeID || user.psid || '';
}

export function getInitials(name) {
    if (!name) return '--';
    const parts = name.split(' ').filter(p => p.length > 0);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return parts[0].substring(0, 2).toUpperCase();
}

export function formatName(name) {
    if (!name) return 'User';
    return name.split(' ').map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ').replace(/-./g, m => m.toUpperCase());
}

export function toggleUserDropdown() {
    const dropdown = document.getElementById('userDropdown');
    if (dropdown) dropdown.classList.toggle('open');
}

export function closeUserDropdown() {
    const dropdown = document.getElementById('userDropdown');
    if (dropdown) dropdown.classList.remove('open');
}

export function viewMyProfile() {
    closeUserDropdown();
    if (currentUser) {
        document.getElementById('psidSingle').value = currentUser.employeeID || currentUser.psid;
        switchView('individual');
        showToast('Viewing your profile');
    }
}

export function checkSavedSession() {
    const savedUser = localStorage.getItem('copilot_user');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            updateUserUI(currentUser);
            document.getElementById('loginScreen').classList.add('hidden');
            document.getElementById('appContainer').classList.add('visible');
        } catch (e) {
            localStorage.removeItem('copilot_user');
        }
    }
}
