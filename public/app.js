const API_URL = 'http://localhost:3000/api';

// Get ID from storage or default to 1
let USER_ID = localStorage.getItem('currentUserId') || 1;

let currentUser = null;
let selectedPhoto = null;

const elements = {
    profilePhoto: document.getElementById('profilePhoto'),
    profileName: document.getElementById('profileName'),
    profileRole: document.getElementById('profileRole'), // New
    profileEmail: document.getElementById('profileEmail'),
    profileCreated: document.getElementById('profileCreated'),
    editBtn: document.getElementById('editBtn'),
    editModal: document.getElementById('editModal'),
    closeModal: document.getElementById('closeModal'),
    cancelBtn: document.getElementById('cancelBtn'),
    editForm: document.getElementById('editForm'),
    nameInput: document.getElementById('nameInput'),
    emailInput: document.getElementById('emailInput'),
    photoInput: document.getElementById('photoInput'),
    photoPreview: document.getElementById('photoPreview'),
    notification: document.getElementById('notification'),
    userSwitcher: document.getElementById('userSwitcher') // New
};

// Helper for pages to wait for auth
window.ensureUserLoaded = async function () {
    if (currentUser) return currentUser;
    await loadProfile();
    return currentUser;
};

async function loadUsersForSwitcher() {
    if (!elements.userSwitcher) return;

    try {
        const res = await fetch(`${API_URL}/users`);
        const users = await res.json();

        elements.userSwitcher.innerHTML = users.map(u =>
            `<option value="${u.id}" ${u.id == USER_ID ? 'selected' : ''}>${u.name} (${u.role || 'No Role'})</option>`
        ).join('');

        elements.userSwitcher.addEventListener('change', (e) => {
            localStorage.setItem('currentUserId', e.target.value);
            window.location.reload();
        });
    } catch (e) {
        console.error("Failed to load users for switcher", e);
    }
}

async function loadProfile() {
    try {
        const response = await fetch(`${API_URL}/profile/${USER_ID}`);

        if (!response.ok) {
            throw new Error('Не удалось загрузить профиль');
        }

        currentUser = await response.json();

        // Only display if we have the elements (we might be on a sub-page)
        if (elements.profileName) {
            displayProfile(currentUser);
        }
    } catch (error) {
        console.error('Error loading profile:', error);
        showNotification('Ошибка загрузки профиля', 'error');
    }
}

function displayProfile(user) {
    if (elements.profilePhoto) elements.profilePhoto.src = user.photo || '/uploads/default-avatar.png';
    if (elements.profileName) elements.profileName.textContent = user.name;
    if (elements.profileEmail) elements.profileEmail.textContent = user.email;

    // Add Role Display if element exists
    const roleEl = document.getElementById('profileRoleValue');
    if (roleEl) roleEl.textContent = user.role || 'Нет роли';

    if (elements.profileCreated) {
        const createdDate = new Date(user.created_at);
        elements.profileCreated.textContent = createdDate.toLocaleDateString('ru-RU', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }
}

function openEditModal() {
    if (!currentUser) return;

    elements.nameInput.value = currentUser.name;
    elements.emailInput.value = currentUser.email;
    elements.photoPreview.src = currentUser.photo || '/uploads/default-avatar.png';
    selectedPhoto = null;

    elements.editModal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeEditModal() {
    elements.editModal.classList.remove('active');
    document.body.style.overflow = '';
    selectedPhoto = null;
}

if (elements.photoInput) {
    elements.photoInput.addEventListener('change', (e) => {
        const file = e.target.files[0];

        if (!file) return;

        if (!file.type.startsWith('image/')) {
            showNotification('Пожалуйста, выберите изображение', 'error');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            showNotification('Размер файла не должен превышать 5 МБ', 'error');
            return;
        }

        selectedPhoto = file;

        const reader = new FileReader();
        reader.onload = (e) => {
            elements.photoPreview.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

async function updateProfile(name, email) {
    try {
        const response = await fetch(`${API_URL}/profile/${USER_ID}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, email })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Ошибка обновления профиля');
        }

        return data.user;
    } catch (error) {
        throw error;
    }
}

async function uploadPhoto() {
    if (!selectedPhoto) return null;

    try {
        const formData = new FormData();
        formData.append('photo', selectedPhoto);

        const response = await fetch(`${API_URL}/profile/${USER_ID}/photo`, {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Ошибка загрузки фото');
        }

        return data.photo;
    } catch (error) {
        throw error;
    }
}

if (elements.editForm) {
    elements.editForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = elements.nameInput.value.trim();
        const email = elements.emailInput.value.trim();

        if (!name || !email) {
            showNotification('Заполните все поля', 'error');
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            showNotification('Введите корректный email', 'error');
            return;
        }

        const submitBtn = elements.editForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Сохранение...</span>';

        try {
            if (selectedPhoto) {
                await uploadPhoto();
            }

            const updatedUser = await updateProfile(name, email);

            currentUser = updatedUser;
            displayProfile(currentUser);

            closeEditModal();
            showNotification('Профиль успешно обновлен', 'success');
        } catch (error) {
            console.error('Error updating profile:', error);
            showNotification(error.message || 'Ошибка обновления профиля', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
        }
    });
}

function showNotification(message, type = 'success') {
    if (!elements.notification) return;
    elements.notification.textContent = message;
    elements.notification.className = `notification ${type}`;
    elements.notification.classList.add('show');

    setTimeout(() => {
        elements.notification.classList.remove('show');
    }, 3000);
}

if (elements.editBtn) elements.editBtn.addEventListener('click', openEditModal);
if (elements.closeModal) elements.closeModal.addEventListener('click', closeEditModal);
if (elements.cancelBtn) elements.cancelBtn.addEventListener('click', closeEditModal);

if (elements.editModal) {
    elements.editModal.addEventListener('click', (e) => {
        if (e.target === elements.editModal) {
            closeEditModal();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && elements.editModal.classList.contains('active')) {
            closeEditModal();
        }
    });
}

// Initial load
loadProfile();
loadUsersForSwitcher();
