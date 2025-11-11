const VALID_USERNAME = 'reclamos';
const VALID_PASSWORD = 'erseptreclamos2025';


window.addEventListener('DOMContentLoaded', function() {
    const isAuthenticated = localStorage.getItem('ersept_authenticated');
    if (isAuthenticated === 'true') {
        window.location.href = 'dashboard.html';
    }
});


document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('loginError');
    
    if (username === VALID_USERNAME && password === VALID_PASSWORD) {

        localStorage.setItem('ersept_authenticated', 'true');
        
        window.location.href = 'dashboard.html';
    } else {
        errorDiv.textContent = 'Usuario o contraseña incorrectos';
        errorDiv.classList.add('show');
        
        setTimeout(() => {
            errorDiv.classList.remove('show');
        }, 3000);
    }
});