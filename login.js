// Credenciales válidas
const VALID_USERNAME = 'reclamos';
const VALID_PASSWORD = 'erseptreclamos2025';

// Verificar si ya está autenticado
window.addEventListener('DOMContentLoaded', function() {
    const isAuthenticated = localStorage.getItem('ersept_authenticated');
    if (isAuthenticated === 'true') {
        window.location.href = 'dashboard.html';
    }
});

// Manejar el formulario de login
document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('loginError');
    
    // Validar credenciales
    if (username === VALID_USERNAME && password === VALID_PASSWORD) {
        // Guardar estado de autenticación
        localStorage.setItem('ersept_authenticated', 'true');
        
        // Redirigir al dashboard
        window.location.href = 'dashboard.html';
    } else {
        errorDiv.textContent = 'Usuario o contraseña incorrectos';
        errorDiv.classList.add('show');
        
        // Limpiar mensaje después de 3 segundos
        setTimeout(() => {
            errorDiv.classList.remove('show');
        }, 3000);
    }
});