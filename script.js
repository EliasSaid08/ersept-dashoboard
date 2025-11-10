(function() {
    emailjs.init("ZI7DKnZbi_eAngHwA");
})();

const SUPABASE_URL = 'https://obxinmwtmexsvgdxavel.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ieGlubXd0bWV4c3ZnZHhhdmVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI2NTc5OTIsImV4cCI6MjA3ODIzMzk5Mn0.ZTmoT6UIkTFljuVtZcm0VWfX4KpRHYNRIfW8Rq40YFc';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let todosReclamos = [];
let todasAudiencias = [];
let reclamoActual = null;
let audienciaActual = null;
let map = null;
let mapMarkers = [];

window.addEventListener('DOMContentLoaded', function() {
    const isAuthenticated = localStorage.getItem('ersept_authenticated');
    if (isAuthenticated !== 'true') {
        window.location.href = 'index.html';
        return;
    }
    
    cargarDashboard();
    cargarReclamos();
    cargarAudiencias();
});

function logout() {
    localStorage.removeItem('ersept_authenticated');
    window.location.href = 'index.html';
}

document.querySelectorAll('.sidebar-item').forEach(item => {
    item.addEventListener('click', function() {
        document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
        this.classList.add('active');
        
        const section = this.dataset.section;
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.getElementById(section).classList.add('active');

        if (section === 'dashboard') {
            cargarDashboard();
        } else if (section === 'reclamos') {
            cargarReclamos();
        } else if (section === 'audiencias') {
            cargarAudiencias();
        }
    });
});

function showAlert(message, type) {
    const alert = document.getElementById('alert');
    alert.textContent = message;
    alert.className = `alert alert-${type} show`;
    
    setTimeout(() => {
        alert.classList.remove('show');
    }, 5000);
}

async function cargarDashboard() {
    try {
        const [reclamosData, audienciasData] = await Promise.all([
            supabase.from('reclamos').select('*'),
            supabase.from('audiencias_publicas').select('*')
        ]);

        if (reclamosData.error) throw reclamosData.error;
        if (audienciasData.error) throw audienciasData.error;

        const totalReclamos = reclamosData.data.length;
        const pendientes = reclamosData.data.filter(r => r.estado === 'pendiente' || !r.estado).length;
        const enProceso = reclamosData.data.filter(r => r.estado === 'en_proceso').length;
        const resueltos = reclamosData.data.filter(r => r.estado === 'resuelto').length;

        const totalAudiencias = audienciasData.data.length;

        document.getElementById('totalReclamos').textContent = totalReclamos;
        document.getElementById('pendientes').textContent = pendientes;
        document.getElementById('enProceso').textContent = enProceso;
        document.getElementById('resueltos').textContent = resueltos;
        document.getElementById('totalAudiencias').textContent = totalAudiencias;
        document.getElementById('audienciasPendientes').textContent = totalAudiencias;

        hacerCardsInteractivas(reclamosData.data, audienciasData.data);

        renderMap(reclamosData.data);
    } catch (error) {
        console.error('Error al cargar dashboard:', error);
        showAlert('Error al cargar el dashboard: ' + error.message, 'error');
    }
}

function hacerCardsInteractivas(reclamos, audiencias) {
    const cards = document.querySelectorAll('.stat-card');
    
    cards.forEach(card => {
        card.style.cursor = 'pointer';
        card.style.transition = 'all 0.3s ease';
        
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-5px)';
            this.style.boxShadow = '0 10px 25px rgba(109, 179, 242, 0.2)';
            this.style.borderColor = '#6db3f2';
        });
        
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
            this.style.boxShadow = 'none';
            this.style.borderColor = '#363636';
        });
    });

    document.getElementById('totalReclamos').closest('.stat-card').addEventListener('click', function() {
        mostrarModalReclamos('Todos los Reclamos', reclamos);
    });

    document.getElementById('pendientes').closest('.stat-card').addEventListener('click', function() {
        const filtrados = reclamos.filter(r => r.estado === 'pendiente' || !r.estado);
        mostrarModalReclamos('Reclamos Pendientes', filtrados);
    });

    document.getElementById('enProceso').closest('.stat-card').addEventListener('click', function() {
        const filtrados = reclamos.filter(r => r.estado === 'en_proceso');
        mostrarModalReclamos('Reclamos en Proceso', filtrados);
    });

    document.getElementById('resueltos').closest('.stat-card').addEventListener('click', function() {
        const filtrados = reclamos.filter(r => r.estado === 'resuelto');
        mostrarModalReclamos('Reclamos Resueltos', filtrados);
    });

    document.getElementById('totalAudiencias').closest('.stat-card').addEventListener('click', function() {
        mostrarModalAudiencias('Todas las Audiencias', audiencias);
    });

    document.getElementById('audienciasPendientes').closest('.stat-card').addEventListener('click', function() {
        mostrarModalAudiencias('Audiencias Pendientes', audiencias);
    });
}

function mostrarModalReclamos(titulo, reclamos) {
    const modalHTML = `
        <div class="modal active" id="modalDashboard">
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h3>${titulo} (${reclamos.length})</h3>
                    <button class="close-btn" onclick="cerrarModalDashboard()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="table-wrapper">
                        <table>
                            <thead>
                                <tr>
                                    <th>N° Reclamo</th>
                                    <th>DNI</th>
                                    <th>Nombre</th>
                                    <th>Localidad</th>
                                    <th>Empresa</th>
                                    <th>Estado</th>
                                    <th>Fecha</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${reclamos.map(r => {
                                    const estado = r.estado || 'pendiente';
                                    const statusClass = estado === 'pendiente' ? 'status-pending' : 
                                                       estado === 'en_proceso' ? 'status-in-progress' : 'status-resolved';
                                    const statusText = estado === 'pendiente' ? 'Pendiente' : 
                                                      estado === 'en_proceso' ? 'En Proceso' : 'Resuelto';
                                    const fecha = new Date(r.fecha_creacion).toLocaleDateString('es-AR');
                                    
                                    return `
                                        <tr>
                                            <td>${String(r.numero_reclamo).padStart(6, '0')}</td>
                                            <td>${r.dni}</td>
                                            <td>${r.nombre_completo}</td>
                                            <td>${r.localidad}</td>
                                            <td>${r.empresa_prestadora}</td>
                                            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                                            <td>${fecha}</td>
                                            <td>
                                                <div class="action-buttons">
                                                    <button class="btn btn-primary" onclick="verDetalleDesdeDashboard('${r.id}')">Ver</button>
                                                    ${estado !== 'resuelto' ? `<button class="btn btn-success" onclick="responderDesdeDashboard('${r.id}')">Responder</button>` : ''}
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                    ${reclamos.length === 0 ? '<div class="loading">No hay reclamos para mostrar</div>' : ''}
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" onclick="irAGestionReclamos()">Ir a Gestión de Reclamos</button>
                    <button class="btn btn-danger" onclick="cerrarModalDashboard()">Cerrar</button>
                </div>
            </div>
        </div>
    `;

    const modalExistente = document.getElementById('modalDashboard');
    if (modalExistente) {
        modalExistente.remove();
    }

    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function mostrarModalAudiencias(titulo, audiencias) {
    const modalHTML = `
        <div class="modal active" id="modalDashboard">
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header">
                    <h3>${titulo} (${audiencias.length})</h3>
                    <button class="close-btn" onclick="cerrarModalDashboard()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="table-wrapper">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>DNI</th>
                                    <th>Nombre</th>
                                    <th>Tipo</th>
                                    <th>Organización</th>
                                    <th>Tema</th>
                                    <th>Fecha Solicitud</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${audiencias.map(a => {
                                    const tipoClass = a.tipo === 'particular' ? 'status-particular' : 'status-organizacion';
                                    const tipoText = a.tipo === 'particular' ? 'Particular' : 'Organización';
                                    const fecha = new Date(a.fecha_solicitud).toLocaleDateString('es-AR');
                                    
                                    return `
                                        <tr>
                                            <td>${a.id}</td>
                                            <td>${a.dni}</td>
                                            <td>${a.nombre_completo}</td>
                                            <td><span class="status-badge ${tipoClass}">${tipoText}</span></td>
                                            <td>${a.organizacion || 'N/A'}</td>
                                            <td>${a.tema}</td>
                                            <td>${fecha}</td>
                                            <td>
                                                <div class="action-buttons">
                                                    <button class="btn btn-primary" onclick="verDetalleAudienciaDesdeDashboard(${a.id})">Ver</button>
                                                    <button class="btn btn-purple" onclick="editarAudienciaDesdeDashboard(${a.id})">Editar</button>
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                    ${audiencias.length === 0 ? '<div class="loading">No hay audiencias para mostrar</div>' : ''}
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" onclick="irAGestionAudiencias()">Ir a Gestión de Audiencias</button>
                    <button class="btn btn-danger" onclick="cerrarModalDashboard()">Cerrar</button>
                </div>
            </div>
        </div>
    `;

    const modalExistente = document.getElementById('modalDashboard');
    if (modalExistente) {
        modalExistente.remove();
    }

    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function cerrarModalDashboard() {
    const modal = document.getElementById('modalDashboard');
    if (modal) {
        modal.remove();
    }
}

function verDetalleDesdeDashboard(id) {
    cerrarModalDashboard();
    verDetalle(id);
}

function responderDesdeDashboard(id) {
    cerrarModalDashboard();
    responder(id);
}

function verDetalleAudienciaDesdeDashboard(id) {
    cerrarModalDashboard();
    verDetalleAudiencia(id);
}

function editarAudienciaDesdeDashboard(id) {
    cerrarModalDashboard();
    editarAudiencia(id);
}

function irAGestionReclamos() {
    cerrarModalDashboard();
    document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
    document.querySelector('[data-section="reclamos"]').classList.add('active');
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById('reclamos').classList.add('active');
    cargarReclamos();
}

function irAGestionAudiencias() {
    cerrarModalDashboard();
    document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
    document.querySelector('[data-section="audiencias"]').classList.add('active');
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById('audiencias').classList.add('active');
    cargarAudiencias();
}

function clearMapMarkers() {
    mapMarkers.forEach(marker => {
        map.removeLayer(marker);
    });
    mapMarkers = [];
}

function renderMap(reclamos) {
    const mapEl = document.getElementById('map');
    
    if (map) {
        clearMapMarkers();
    } else {
        map = L.map('map').setView([-26.8083, -65.2176], 10);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 20
        }).addTo(map);

        const legend = L.control({ position: 'topright' });
        legend.onAdd = function(map) {
            const div = L.DomUtil.create('div', 'heatmap-legend');
            div.innerHTML = `
                <h4>Densidad de Reclamos</h4>
                <div class="heatmap-gradient"></div>
                <div class="heatmap-labels">
                    <span>Baja</span>
                    <span>Alta</span>
                </div>
            `;
            return div;
        };
        legend.addTo(map);

        const title = L.control({ position: 'topleft' });
        title.onAdd = function(map) {
            const div = L.DomUtil.create('div', 'map-title');
            div.innerHTML = `
                <div style="background: rgba(255,255,255,0.9); padding: 8px 12px; border-radius: 4px; border: 1px solid #ccc; font-weight: bold; color: #333;">
                    📍 Provincia de Tucumán
                </div>
            `;
            return div;
        };
        title.addTo(map);
    }

    const coordenadasTucuman = {
        'San Miguel de Tucumán': [-26.8083, -65.2176],
        'Yerba Buena': [-26.8167, -65.3167],
        'Tafí Viejo': [-26.7333, -65.2667],
        'Banda del Río Salí': [-26.8500, -65.1667],
        'Aguilares': [-27.4333, -65.6167],
        'Concepción': [-27.3333, -65.5833],
        'Monteros': [-27.1667, -65.5000],
        'Famaillá': [-27.0500, -65.4000],
        'Lules': [-26.9286, -65.3389],
        'Simoca': [-27.2667, -65.3500],
        'Trancas': [-26.2167, -65.2833],
        'Burruyacú': [-26.5000, -64.7500],
        'Cruz Alta': [-26.9833, -65.3667],
        'La Cocha': [-27.7667, -65.5833],
        'Graneros': [-27.6500, -65.4333],
        'Alberdi': [-27.5833, -65.6167],
        'Chicligasta': [-27.4333, -65.7167],
        'Juan Bautista Alberdi': [-27.5833, -65.6167],
        'Leales': [-27.1667, -65.3000],
        'Río Chico': [-27.4167, -65.8333],
        'Capital': [-26.8083, -65.2176],
        'Tafí del Valle': [-26.8500, -65.7000]
    };

    const reclamosPorLocalidad = {};
    reclamos.forEach(r => {
        const localidad = r.localidad || 'Sin localidad';
        if (!reclamosPorLocalidad[localidad]) {
            reclamosPorLocalidad[localidad] = [];
        }
        reclamosPorLocalidad[localidad].push(r);
    });

    let maxReclamos = 1;
    Object.values(reclamosPorLocalidad).forEach(reclamosLoc => {
        if (reclamosLoc.length > maxReclamos) {
            maxReclamos = reclamosLoc.length;
        }
    });

    function getColor(cantidad) {
        if (cantidad === 0) return '#4CAF50';
        if (cantidad <= Math.max(1, maxReclamos * 0.25)) return '#FFEB3B';
        if (cantidad <= Math.max(1, maxReclamos * 0.5)) return '#FF9800';
        return '#F44336';
    }

    Object.entries(reclamosPorLocalidad).forEach(([localidad, reclamosLoc]) => {
        const coordenadas = coordenadasTucuman[localidad];
        
        if (coordenadas) {
            const cantidad = reclamosLoc.length;
            const pendientes = reclamosLoc.filter(r => r.estado === 'pendiente' || !r.estado).length;
            const enProceso = reclamosLoc.filter(r => r.estado === 'en_proceso').length;
            const resueltos = reclamosLoc.filter(r => r.estado === 'resuelto').length;

            const marker = L.circleMarker(coordenadas, {
                radius: Math.max(15, Math.min(40, cantidad * 3)),
                fillColor: getColor(cantidad),
                color: '#333333',
                weight: 2,
                opacity: 1,
                fillOpacity: 0.8
            }).addTo(map);

            marker.bindPopup(`
                <div style="color: #333; min-width: 220px; font-family: Arial, sans-serif;">
                    <h3 style="margin: 0 0 10px 0; color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 5px;">${localidad}</h3>
                    <div style="font-size: 14px; line-height: 1.4;">
                        <div style="margin-bottom: 5px;"><strong>Total de reclamos:</strong> <span style="color: #2c3e50; font-weight: bold;">${cantidad}</span></div>
                        <div style="margin-bottom: 5px; color: #e67e22;"><strong>Pendientes:</strong> ${pendientes}</div>
                        <div style="margin-bottom: 5px; color: #3498db;"><strong>En proceso:</strong> ${enProceso}</div>
                        <div style="margin-bottom: 5px; color: #27ae60;"><strong>Resueltos:</strong> ${resueltos}</div>
                    </div>
                </div>
            `);

            marker.bindTooltip(`
                <strong>${localidad}</strong><br/>
                ${cantidad} reclamo${cantidad !== 1 ? 's' : ''}
            `, {
                permanent: false,
                direction: 'top'
            });

            mapMarkers.push(marker);
        }
    });

    if (reclamos.length === 0) {
        const noDataMarker = L.marker([-26.8083, -65.2176]).addTo(map);
        noDataMarker.bindPopup(`
            <div style="color: #333; text-align: center;">
                <h3>No hay reclamos registrados</h3>
                <p>No se encontraron reclamos para mostrar en el mapa.</p>
            </div>
        `).openPopup();
        mapMarkers.push(noDataMarker);
    }
}

async function cargarReclamos() {
    try {
        const { data, error } = await supabase
            .from('reclamos')
            .select('*')
            .order('fecha_creacion', { ascending: false });

        if (error) throw error;

        todosReclamos = data;
        renderTableReclamos(data);
    } catch (error) {
        console.error('Error al cargar reclamos:', error);
        showAlert('Error al cargar los reclamos: ' + error.message, 'error');
    }
}

function renderTableReclamos(reclamos) {
    const tableContent = document.getElementById('tableContentReclamos');
    
    if (reclamos.length === 0) {
        tableContent.innerHTML = '<div class="loading">No hay reclamos para mostrar</div>';
        return;
    }

    let html = `
        <div class="table-wrapper">
            <table>
                <thead>
                    <tr>
                        <th>N° Reclamo</th>
                        <th>DNI</th>
                        <th>Nombre</th>
                        <th>Localidad</th>
                        <th>Empresa</th>
                        <th>Estado</th>
                        <th>Fecha</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
    `;

    reclamos.forEach(r => {
        const estado = r.estado || 'pendiente';
        const statusClass = estado === 'pendiente' ? 'status-pending' : 
                           estado === 'en_proceso' ? 'status-in-progress' : 'status-resolved';
        const statusText = estado === 'pendiente' ? 'Pendiente' : 
                          estado === 'en_proceso' ? 'En Proceso' : 'Resuelto';
        
        const fecha = new Date(r.fecha_creacion).toLocaleDateString('es-AR');

        html += `
            <tr>
                <td>${String(r.numero_reclamo).padStart(6, '0')}</td>
                <td>${r.dni}</td>
                <td>${r.nombre_completo}</td>
                <td>${r.localidad}</td>
                <td>${r.empresa_prestadora}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>${fecha}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-primary" onclick="verDetalle('${r.id}')">Ver</button>
                        ${estado !== 'resuelto' ? `<button class="btn btn-success" onclick="responder('${r.id}')">Responder</button>` : ''}
                        <button class="btn btn-danger" onclick="eliminarReclamo('${r.id}')">Eliminar</button>
                    </div>
                </td>
            </tr>
        `;
    });

    html += `
                </tbody>
            </table>
        </div>
    `;

    tableContent.innerHTML = html;
}

document.getElementById('searchInputReclamos').addEventListener('input', filtrarReclamos);
document.getElementById('filterStatusReclamos').addEventListener('change', filtrarReclamos);

function filtrarReclamos() {
    const searchTerm = document.getElementById('searchInputReclamos').value.toLowerCase();
    const statusFilter = document.getElementById('filterStatusReclamos').value;

    let filtered = todosReclamos;

    if (searchTerm) {
        filtered = filtered.filter(r => 
            String(r.numero_reclamo).includes(searchTerm) ||
            r.dni.toLowerCase().includes(searchTerm) ||
            r.nombre_completo.toLowerCase().includes(searchTerm)
        );
    }

    if (statusFilter) {
        filtered = filtered.filter(r => (r.estado || 'pendiente') === statusFilter);
    }

    renderTableReclamos(filtered);
}

function verDetalle(id) {
    const reclamo = todosReclamos.find(r => r.id === id);
    if (!reclamo) return;

    const estado = reclamo.estado || 'pendiente';
    const statusClass = estado === 'pendiente' ? 'status-pending' : 
                       estado === 'en_proceso' ? 'status-in-progress' : 'status-resolved';
    const statusText = estado === 'pendiente' ? 'Pendiente' : 
                      estado === 'en_proceso' ? 'En Proceso' : 'Resuelto';

    const html = `
        <div class="detail-grid">
            <div class="detail-row">
                <label>Número de Reclamo</label>
                <div class="value">${String(reclamo.numero_reclamo).padStart(6, '0')}</div>
            </div>
            <div class="detail-row">
                <label>Estado</label>
                <div class="value"><span class="status-badge ${statusClass}">${statusText}</span></div>
            </div>
            <div class="detail-row">
                <label>DNI</label>
                <div class="value">${reclamo.dni}</div>
            </div>
            <div class="detail-row">
                <label>Nombre Completo</label>
                <div class="value">${reclamo.nombre_completo}</div>
            </div>
            <div class="detail-row">
                <label>Teléfono</label>
                <div class="value">${reclamo.telefono}</div>
            </div>
            <div class="detail-row">
                <label>Email</label>
                <div class="value">${reclamo.correo || 'No proporcionado'}</div>
            </div>
            <div class="detail-row">
                <label>Localidad</label>
                <div class="value">${reclamo.localidad}</div>
            </div>
            <div class="detail-row">
                <label>Dirección</label>
                <div class="value">${reclamo.direccion}</div>
            </div>
            <div class="detail-row">
                <label>Empresa Prestadora</label>
                <div class="value">${reclamo.empresa_prestadora}</div>
            </div>
            <div class="detail-row">
                <label>Número de Servicio</label>
                <div class="value">${reclamo.numero_servicio}</div>
            </div>
        </div>
        <div class="detail-row">
            <label>Declaración del Reclamo</label>
            <div class="value">${reclamo.declaracion_reclamo}</div>
        </div>
        ${reclamo.factura_url ? `
        <div class="detail-row">
            <label>Factura Adjunta</label>
            <img src="${reclamo.factura_url}" alt="Factura" class="factura-img" onclick="window.open('${reclamo.factura_url}', '_blank')">
        </div>
        ` : ''}
        ${reclamo.respuesta ? `
        <div class="detail-row">
            <label>Respuesta</label>
            <div class="value">${reclamo.respuesta}</div>
        </div>
        ` : ''}
        <div class="detail-row">
            <label>Fecha de Creación</label>
            <div class="value">${new Date(reclamo.fecha_creacion).toLocaleString('es-AR')}</div>
        </div>
    `;

    document.getElementById('modalDetalleBody').innerHTML = html;
    document.getElementById('modalDetalle').classList.add('active');
}

function closeModal() {
    document.getElementById('modalDetalle').classList.remove('active');
}

function responder(id) {
    const reclamo = todosReclamos.find(r => r.id === id);
    if (!reclamo) return;

    reclamoActual = reclamo;
    document.getElementById('respuestaText').value = reclamo.respuesta || '';
    document.getElementById('nuevoEstado').value = reclamo.estado || 'en_proceso';
    document.getElementById('modalResponder').classList.add('active');
}

function closeModalResponder() {
    document.getElementById('modalResponder').classList.remove('active');
    reclamoActual = null;
}

async function enviarCorreoNotificacion(reclamo, respuesta, nuevoEstado) {
    try {
        if (!reclamo.correo) {
            console.log('El cliente no tiene correo electrónico registrado');
            return false;
        }

        const estadoTexto = nuevoEstado === 'en_proceso' ? 'En Proceso' : 'Resuelto';
        
        const templateParams = {
            to_email: reclamo.correo,
            to_name: reclamo.nombre_completo,
            numero_reclamo: String(reclamo.numero_reclamo).padStart(6, '0'),
            estado: estadoTexto,
            respuesta: respuesta,
            fecha: new Date().toLocaleDateString('es-AR')
        };

        const response = await emailjs.send(
            "erseptreclamos",
            "template_nwyq4ag",
            templateParams
        );

        console.log('Correo enviado exitosamente:', response);
        return true;
    } catch (error) {
        console.error('Error al enviar correo:', error);
        return false;
    }
}

async function enviarRespuesta() {
    if (!reclamoActual) return;

    const respuesta = document.getElementById('respuestaText').value.trim();
    const nuevoEstado = document.getElementById('nuevoEstado').value;
    const enviarCorreo = document.getElementById('enviarCorreo').checked;

    if (!respuesta) {
        showAlert('Por favor ingrese una respuesta', 'error');
        return;
    }

    try {
        const updateData = {
            respuesta: respuesta,
            estado: nuevoEstado
        };

        console.log('Actualizando reclamo:', reclamoActual.id, 'con datos:', updateData);

        const { data, error } = await supabase
            .from('reclamos')
            .update(updateData)
            .eq('id', reclamoActual.id);

        if (error) {
            console.error('Error detallado de Supabase:', error);
            throw error;
        }

        if (enviarCorreo && reclamoActual.correo) {
            const correoEnviado = await enviarCorreoNotificacion(reclamoActual, respuesta, nuevoEstado);
            
            if (correoEnviado) {
                document.getElementById('modalConfirmacionCorreo').classList.add('active');
            } else {
                showAlert('Respuesta enviada, pero no se pudo enviar la notificación por correo', 'error');
            }
        } else {
            showAlert('Respuesta enviada exitosamente', 'success');
        }

        closeModalResponder();
        cargarReclamos();
        cargarDashboard();
    } catch (error) {
        console.error('Error al enviar respuesta:', error);
        showAlert('Error al enviar la respuesta: ' + error.message, 'error');
    }
}

function cerrarModalConfirmacion() {
    document.getElementById('modalConfirmacionCorreo').classList.remove('active');
}

async function eliminarReclamo(id) {
    if (!confirm('¿Está seguro de que desea eliminar este reclamo?')) {
        return;
    }

    try {
        const { data, error } = await supabase
            .from('reclamos')
            .delete()
            .eq('id', id);

        if (error) throw error;

        showAlert('Reclamo eliminado exitosamente', 'success');
        cargarReclamos();
        cargarDashboard();
    } catch (error) {
        console.error('Error al eliminar reclamo:', error);
        showAlert('Error al eliminar el reclamo: ' + error.message, 'error');
    }
}

async function cargarAudiencias() {
    try {
        const { data, error } = await supabase
            .from('audiencias_publicas')
            .select('*')
            .order('fecha_solicitud', { ascending: false });

        if (error) throw error;

        todasAudiencias = data;
        renderTableAudiencias(data);
    } catch (error) {
        console.error('Error al cargar audiencias:', error);
        showAlert('Error al cargar las audiencias: ' + error.message, 'error');
    }
}

function renderTableAudiencias(audiencias) {
    const tableContent = document.getElementById('tableContentAudiencias');
    
    if (audiencias.length === 0) {
        tableContent.innerHTML = '<div class="loading">No hay audiencias para mostrar</div>';
        return;
    }

    let html = `
        <div class="table-wrapper">
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>DNI</th>
                        <th>Nombre</th>
                        <th>Tipo</th>
                        <th>Organización</th>
                        <th>Tema</th>
                        <th>Fecha Solicitud</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
    `;

    audiencias.forEach(a => {
        const tipoClass = a.tipo === 'particular' ? 'status-particular' : 'status-organizacion';
        const tipoText = a.tipo === 'particular' ? 'Particular' : 'Organización';
        const fecha = new Date(a.fecha_solicitud).toLocaleDateString('es-AR');

        html += `
            <tr>
                <td>${a.id}</td>
                <td>${a.dni}</td>
                <td>${a.nombre_completo}</td>
                <td><span class="status-badge ${tipoClass}">${tipoText}</span></td>
                <td>${a.organizacion || 'N/A'}</td>
                <td>${a.tema}</td>
                <td>${fecha}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-primary" onclick="verDetalleAudiencia(${a.id})">Ver</button>
                        <button class="btn btn-purple" onclick="editarAudiencia(${a.id})">Editar</button>
                        <button class="btn btn-danger" onclick="eliminarAudiencia(${a.id})">Eliminar</button>
                    </div>
                </td>
            </tr>
        `;
    });

    html += `
                </tbody>
            </table>
        </div>
    `;

    tableContent.innerHTML = html;
}

document.getElementById('searchInputAudiencias').addEventListener('input', filtrarAudiencias);
document.getElementById('filterTipoAudiencias').addEventListener('change', filtrarAudiencias);

function filtrarAudiencias() {
    const searchTerm = document.getElementById('searchInputAudiencias').value.toLowerCase();
    const tipoFilter = document.getElementById('filterTipoAudiencias').value;

    let filtered = todasAudiencias;

    if (searchTerm) {
        filtered = filtered.filter(a => 
            a.dni.toLowerCase().includes(searchTerm) ||
            a.nombre_completo.toLowerCase().includes(searchTerm) ||
            a.tema.toLowerCase().includes(searchTerm) ||
            (a.organizacion && a.organizacion.toLowerCase().includes(searchTerm))
        );
    }

    if (tipoFilter) {
        filtered = filtered.filter(a => a.tipo === tipoFilter);
    }

    renderTableAudiencias(filtered);
}

function verDetalleAudiencia(id) {
    const audiencia = todasAudiencias.find(a => a.id === id);
    if (!audiencia) return;

    const tipoClass = audiencia.tipo === 'particular' ? 'status-particular' : 'status-organizacion';
    const tipoText = audiencia.tipo === 'particular' ? 'Particular' : 'Organización';

    const html = `
        <div class="detail-grid">
            <div class="detail-row">
                <label>ID</label>
                <div class="value">${audiencia.id}</div>
            </div>
            <div class="detail-row">
                <label>Tipo</label>
                <div class="value"><span class="status-badge ${tipoClass}">${tipoText}</span></div>
            </div>
            <div class="detail-row">
                <label>DNI</label>
                <div class="value">${audiencia.dni}</div>
            </div>
            <div class="detail-row">
                <label>Nombre Completo</label>
                <div class="value">${audiencia.nombre_completo}</div>
            </div>
            <div class="detail-row">
                <label>Correo Electrónico</label>
                <div class="value">${audiencia.correo_electronico || 'No proporcionado'}</div>
            </div>
            ${audiencia.tipo === 'organizacion' ? `
            <div class="detail-row">
                <label>Organización</label>
                <div class="value">${audiencia.organizacion}</div>
            </div>
            ` : ''}
        </div>
        <div class="detail-row">
            <label>Tema</label>
            <div class="value">${audiencia.tema}</div>
        </div>
        <div class="detail-row">
            <label>Fecha de Solicitud</label>
            <div class="value">${new Date(audiencia.fecha_solicitud).toLocaleString('es-AR')}</div>
        </div>
        <div class="detail-row">
            <label>Fecha de Registro</label>
            <div class="value">${new Date(audiencia.created_at).toLocaleString('es-AR')}</div>
        </div>
    `;

    document.getElementById('modalDetalleAudienciaBody').innerHTML = html;
    document.getElementById('modalDetalleAudiencia').classList.add('active');
}

function closeModalAudiencia() {
    document.getElementById('modalDetalleAudiencia').classList.remove('active');
}

function editarAudiencia(id) {
    const audiencia = todasAudiencias.find(a => a.id === id);
    if (!audiencia) return;

    audienciaActual = audiencia;
    
    const nuevoTema = prompt('Ingrese el nuevo tema:', audiencia.tema);
    if (nuevoTema && nuevoTema.trim() !== '') {
        actualizarAudiencia(id, { tema: nuevoTema.trim() });
    }
}

async function actualizarAudiencia(id, datos) {
    try {
        const { data, error } = await supabase
            .from('audiencias_publicas')
            .update(datos)
            .eq('id', id);

        if (error) throw error;

        showAlert('Audiencia actualizada exitosamente', 'success');
        cargarAudiencias();
        cargarDashboard();
    } catch (error) {
        console.error('Error al actualizar audiencia:', error);
        showAlert('Error al actualizar la audiencia: ' + error.message, 'error');
    }
}

async function eliminarAudiencia(id) {
    if (!confirm('¿Está seguro de que desea eliminar esta audiencia?')) {
        return;
    }

    try {
        const { data, error } = await supabase
            .from('audiencias_publicas')
            .delete()
            .eq('id', id);

        if (error) throw error;

        showAlert('Audiencia eliminada exitosamente', 'success');
        cargarAudiencias();
        cargarDashboard();
    } catch (error) {
        console.error('Error al eliminar audiencia:', error);
        showAlert('Error al eliminar la audiencia: ' + error.message, 'error');
    }
}

console.log('EmailJS configurado:', typeof emailjs !== 'undefined');