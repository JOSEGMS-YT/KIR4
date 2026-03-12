document.addEventListener('DOMContentLoaded', () => {
    // --- THEME INIT ---
    const savedTheme = localStorage.getItem('appTheme') || 'saas';
    document.documentElement.setAttribute('data-theme', savedTheme);

    // --- AUTO UPDATER LÓGICA ---
    const notification = document.getElementById('notification');
    const message = document.getElementById('message');
    const restartButton = document.getElementById('restart-button');

    if (window.electronAPI) {
        window.electronAPI.onUpdateAvailable(() => {
            notification.classList.remove('hidden');
            message.innerText = 'Una nueva actualización está disponible. Descargando...';
        });

        window.electronAPI.onUpdateDownloaded(() => {
            notification.classList.remove('hidden');
            message.innerText = 'Actualización descargada. Se instalará al reiniciar.';
            restartButton.style.display = 'inline-block';
            restartButton.innerText = 'Reiniciar Ahora';
        });

        restartButton.addEventListener('click', () => {
            window.electronAPI.restartApp();
        });
    }

    // --- STATE ---
    let players = JSON.parse(localStorage.getItem('coachingPlayers')) || [];

    // --- DOM ELEMENTS ---
    const navItems = document.querySelectorAll('nav li');
    const sections = document.querySelectorAll('.content-section');
    const playersList = document.getElementById('players-list');
    
    // Stats Elements
    const totalPlayersEl = document.getElementById('total-players');
    const teamKdEl = document.getElementById('team-kd');
    const teamWrEl = document.getElementById('team-wr');

    // Filter & Search
    const searchInput = document.getElementById('search-input');
    const roleFilter = document.getElementById('role-filter');

    // Form
    const playerForm = document.getElementById('player-form');
    const formTabs = document.querySelectorAll('.tab-btn');
    const formContents = document.querySelectorAll('.form-tab-content');
    const btnNextTab = document.getElementById('btn-next-tab');
    const btnPrevTab = document.getElementById('btn-prev-tab');
    const btnSubmitForm = document.getElementById('btn-submit-form');
    const progressText = document.getElementById('form-progress-text');

    // Modal
    const modal = document.getElementById('player-modal');
    const closeModalBtn = document.getElementById('close-modal');
    const modalContentArea = document.getElementById('modal-content-area');

    // Theme Selector
    const themeSelector = document.getElementById('app-theme');
    if (themeSelector) {
        themeSelector.value = savedTheme;
        themeSelector.addEventListener('change', (e) => {
            const newTheme = e.target.value;
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('appTheme', newTheme);
        });
    }

    // --- NAVIGATION LOGIC ---
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            const targetId = item.getAttribute('data-target');
            sections.forEach(sec => {
                sec.classList.remove('active');
                if (sec.id === targetId) sec.classList.add('active');
            });
        });
    });

    // --- FORM TABS LOGIC ---
    let currentTabIndex = 0;
    
    function updateTabs() {
        formTabs.forEach((tab, index) => {
            if(index === currentTabIndex) {
                tab.classList.add('active');
                formContents[index].classList.add('active');
            } else {
                tab.classList.remove('active');
                formContents[index].classList.remove('active');
            }
        });

        // Update Buttons
        btnPrevTab.style.display = currentTabIndex === 0 ? 'none' : 'inline-flex';
        
        if (currentTabIndex === formTabs.length - 1) {
            btnNextTab.style.display = 'none';
            btnSubmitForm.style.display = 'inline-flex';
        } else {
            btnNextTab.style.display = 'inline-flex';
            btnSubmitForm.style.display = 'none';
        }

        progressText.innerText = `Paso ${currentTabIndex + 1} de ${formTabs.length}`;
    }

    formTabs.forEach((tab, index) => {
        tab.addEventListener('click', (e) => {
            e.preventDefault();
            currentTabIndex = index;
            updateTabs();
        });
    });

    btnNextTab.addEventListener('click', () => {
        if(currentTabIndex < formTabs.length - 1) {
            currentTabIndex++;
            updateTabs();
        }
    });

    btnPrevTab.addEventListener('click', () => {
        if(currentTabIndex > 0) {
            currentTabIndex--;
            updateTabs();
        }
    });

    // --- DATA MANAGEMENT ---
    function computeTeamStats() {
        totalPlayersEl.innerText = players.length;
        if (players.length === 0) {
            teamKdEl.innerText = "0.00";
            teamWrEl.innerText = "0%";
            return;
        }

        let totalKd = 0, totalWr = 0;
        let validKdCount = 0, validWrCount = 0;

        players.forEach(p => {
            if (p.kd_ratio && !isNaN(parseFloat(p.kd_ratio))) {
                totalKd += parseFloat(p.kd_ratio);
                validKdCount++;
            }
            if (p.win_rate && !isNaN(parseFloat(p.win_rate))) {
                totalWr += parseFloat(p.win_rate);
                validWrCount++;
            }
        });

        teamKdEl.innerText = validKdCount > 0 ? (totalKd / validKdCount).toFixed(2) : "0.00";
        teamWrEl.innerText = validWrCount > 0 ? Math.round(totalWr / validWrCount) + "%" : "0%";
    }

    function savePlayers() {
        localStorage.setItem('coachingPlayers', JSON.stringify(players));
        renderPlayers();
    }

    // renderPlayers loop over data to generate Table Rows
    function renderPlayers() {
        computeTeamStats();
        const list = document.getElementById('players-list-tbody');
        if (!list) return;
        
        list.innerHTML = '';
        
        let filteredPlayers = players;
        
        // Apply search filter
        const searchTerm = searchInput.value.toLowerCase();
        if (searchTerm) {
            filteredPlayers = filteredPlayers.filter(p => 
                p.nickname.toLowerCase().includes(searchTerm) || 
                p.playerId.toLowerCase().includes(searchTerm)
            );
        }
        
        // Apply role filter
        const roleTerm = roleFilter.value;
        if (roleTerm !== 'all') {
            filteredPlayers = filteredPlayers.filter(p => p.role === roleTerm);
        }

        // Apply Internal Ranking Sort (Highest Rating First)
        filteredPlayers.sort((a, b) => {
            const ratingA = a.ratings && a.ratings.playerRating ? Number(a.ratings.playerRating) : 0;
            const ratingB = b.ratings && b.ratings.playerRating ? Number(b.ratings.playerRating) : 0;
            return ratingB - ratingA;
        });

        if (filteredPlayers.length === 0) {
            list.innerHTML = `<tr><td colspan="8" style="text-align:center; color: var(--text-muted); padding: 2rem;">No se encontraron jugadores que coincidan con la búsqueda.</td></tr>`;
            return;
        }

        filteredPlayers.forEach((player, index) => {
            const tr = document.createElement('tr');
            
            // Format metrics strings or fallbacks
            const kd = player.kd_ratio || '0.00';
            const dmg = player.avg_damage || '0';
            const hs = player.headshot_pct ? player.headshot_pct + '%' : '0%';
            
            // Player Rating Engine!
            const rating = player.ratings && player.ratings.playerRating ? parseFloat(player.ratings.playerRating).toFixed(1) : '-';
            let ratingColor = 'var(--text-muted)';
            if (rating >= 8.5) ratingColor = '#f59e0b'; // Gold MVP
            else if (rating >= 7.0) ratingColor = '#10b981'; // Green Solid
            else if (rating >= 5.0) ratingColor = '#0ea5e9'; // Avg Blue
            else if (rating !== '-') ratingColor = '#ef4444'; // Red Poor
            
            const isMVP = index === 0 && rating !== '-' ? '<span style="background:var(--primary); color:white; font-size: 0.7rem; padding: 2px 6px; border-radius: 4px; margin-left: 0.5rem; font-weight: bold;">MVP</span>' : '';

            tr.innerHTML = `
                <td class="t-id">${player.playerId}</td>
                <td class="t-name">
                    ${player.nickname || 'Unknown'} 
                    ${isMVP}
                </td>
                <td><span class="t-role">${player.role || 'N/A'}</span></td>
                <td class="num-col" style="font-weight: bold; color: ${ratingColor};">${rating}</td>
                <td class="num-col">${kd}</td>
                <td class="num-col">${dmg}</td>
                <td class="num-col">${hs}</td>
                <td>
                    <button class="t-btn btn-view" data-index="${index}" title="Ver Dossier"><i class="ph ph-article"></i></button>
                    <button class="t-btn btn-edit" data-index="${index}" title="Editar Jugador"><i class="ph ph-pencil-simple"></i></button>
                    <button class="t-btn btn-del" data-index="${index}" title="Eliminar"><i class="ph ph-trash"></i></button>
                </td>
            `;

            // Row click acts as View action if not clicking buttons directly
            tr.addEventListener('click', (e) => {
                if (!e.target.closest('button')) {
                    const idx = tr.querySelector('.btn-view').getAttribute('data-index');
                    viewPlayerDetails(idx, filteredPlayers);
                }
            });

            list.appendChild(tr);
        });

        // Add event listeners for table buttons
        document.querySelectorAll('.btn-view').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                viewPlayerDetails(btn.getAttribute('data-index'), filteredPlayers);
            });
        });

        document.querySelectorAll('.btn-edit').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                editPlayer(btn.getAttribute('data-index'), filteredPlayers);
            });
        });

        document.querySelectorAll('.btn-del').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                deletePlayer(btn.getAttribute('data-index'), filteredPlayers);
            });
        });
    }

    function viewPlayerDetails(index, currentFilteredPlayers) {
        const player = currentFilteredPlayers[index];
        // Find the original index in the 'players' array
        const originalIndex = players.findIndex(p => p.playerId === player.playerId);
        if (originalIndex !== -1) {
            openModal(originalIndex);
        }
    }

    function editPlayer(index, currentFilteredPlayers) {
        const player = currentFilteredPlayers[index];
        // Find the original index in the 'players' array
        const originalIndex = players.findIndex(p => p.playerId === player.playerId);
        if (originalIndex === -1) return;

        // Populate form fields
        document.getElementById('playerId').value = player.playerId || '';
        document.getElementById('nickname').value = player.nickname || '';
        document.getElementById('age').value = player.age || '';
        document.getElementById('country').value = player.country || '';
        document.getElementById('role').value = player.role || '';
        document.getElementById('team').value = player.team || '';
        document.getElementById('device').value = player.device || '';
        document.getElementById('sensitivity').value = player.sensitivity || '';
        document.getElementById('dpi_hud').value = player.dpi_hud || '';
        document.getElementById('hours').value = player.hours || '';
        document.getElementById('experience').value = player.experience || '';

        document.getElementById('avg_kills').value = player.avg_kills || '';
        document.getElementById('avg_damage').value = player.avg_damage || '';
        document.getElementById('kd_ratio').value = player.kd_ratio || '';
        document.getElementById('headshot_pct').value = player.headshot_pct || '';
        document.getElementById('accuracy_pct').value = player.accuracy_pct || '';
        document.getElementById('survival_time').value = player.survival_time || '';
        document.getElementById('avg_position').value = player.avg_position || '';
        document.getElementById('win_rate').value = player.win_rate || '';
        document.getElementById('good_nades').value = player.good_nades || '';
        document.getElementById('team_support').value = player.team_support || '';

        // Load PRO Eval
        if (player.proEval) {
            document.getElementById('p-rot').value = player.proEval.rot || 50;
            document.getElementById('p-dec').value = player.proEval.dec || 50;
            document.getElementById('p-comms').value = player.proEval.comms || 50;
            document.getElementById('p-clutch').value = player.proEval.clutch || 50;
            document.getElementById('p-disc').value = player.proEval.disc || 50;
        } else {
            // Reset to default if no proEval data
            document.getElementById('p-rot').value = 50;
            document.getElementById('p-dec').value = 50;
            document.getElementById('p-comms').value = 50;
            document.getElementById('p-clutch').value = 50;
            document.getElementById('p-disc').value = 50;
        }

        document.getElementById('error_mechanics').value = player.error_mechanics || '';
        document.getElementById('error_positioning').value = player.error_positioning || '';
        document.getElementById('error_communication').value = player.error_communication || '';
        document.getElementById('error_rotation').value = player.error_rotation || '';
        document.getElementById('error_timing').value = player.error_timing || '';
        document.getElementById('feedback_strengths').value = player.feedback_strengths || '';
        document.getElementById('feedback_weaknesses').value = player.feedback_weaknesses || '';
        document.getElementById('feedback_improvements').value = player.feedback_improvements || '';

        document.getElementById('training_type').value = player.training_type || '';
        document.getElementById('training_exercise').value = player.training_exercise || '';
        document.getElementById('training_duration').value = player.training_duration || '';
        document.getElementById('training_difficulty').value = player.training_difficulty || '';
        document.getElementById('training_result').value = player.training_result || '';

        document.getElementById('scrim_rival').value = player.scrim_rival || '';
        document.getElementById('scrim_map').value = player.scrim_map || '';
        document.getElementById('scrim_result').value = player.scrim_result || '';
        document.getElementById('scrim_macro_errors').value = player.scrim_macro_errors || '';
        document.getElementById('scrim_our_strategy').value = player.scrim_our_strategy || '';
        document.getElementById('scrim_rival_strategy').value = player.scrim_rival_strategy || '';
        document.getElementById('vod_link').value = player.vod_link || '';
        document.getElementById('vod_timestamp').value = player.vod_timestamp || '';
        document.getElementById('vod_error_type').value = player.vod_error_type || '';
        document.getElementById('vod_comment').value = player.vod_comment || '';

        // Store the original index for updating
        playerForm.dataset.editingIndex = originalIndex;

        // Switch to the form section and first tab
        navItems[1].click(); // Assuming form is the second nav item
        currentTabIndex = 0;
        updateTabs();
    }

    function deletePlayer(index, currentFilteredPlayers) {
        const player = currentFilteredPlayers[index];
        const originalIndex = players.findIndex(p => p.playerId === player.playerId);
        if (originalIndex === -1) return;

        if (confirm('ATENCIÓN: ¿Estás seguro de eliminar todo el historial y ficha de este jugador de forma permanente?')) {
            players.splice(originalIndex, 1);
            savePlayers();
        }
    }

    // --- MODAL LOGIC (PLAYER DOSSIER) ---
    function openModal(index) {
        const player = players[index];
        modalContentArea.innerHTML = '';
        
        let trainingHtml = '<p style="color:var(--text-muted); font-size:0.9rem;">Sin registros de entrenamiento.</p>';
        if (player.training_type) {
            trainingHtml = `
                <div style="background: rgba(255,255,255,0.03); padding: 1rem; border-radius: 8px; border-left: 3px solid var(--primary);">
                    <div style="font-weight:bold; color:var(--primary);">${player.training_type}</div>
                    <div style="font-size:0.9rem; color:var(--text-muted); margin-bottom: 0.5rem;">Rutina: ${player.training_exercise}</div>
                    <div style="display:flex; gap: 1rem; font-size: 0.85rem; margin-bottom: 0.5rem;">
                        <span><i class="ph ph-clock"></i> ${player.training_duration} mins</span>
                        <span><i class="ph ph-fire"></i> Dificultad: ${player.training_difficulty}/10</span>
                    </div>
                    <p style="font-size: 0.9rem; line-height: 1.4;">"${player.training_result}"</p>
                </div>
            `;
        }

        const rating = player.ratings?.playerRating || '-';
        const combat = player.ratings?.combatScore || '-';
        const macro = player.ratings?.macroScore || '-';
        const survive = player.ratings?.survivalScore || '-';
        const impact = player.ratings?.impactScore || '-';
        
        let ratingColor = 'var(--text-muted)';
        if (rating >= 8.5) ratingColor = '#f59e0b';
        else if (rating >= 7.0) ratingColor = '#10b981';
        else if (rating >= 5.0) ratingColor = '#0ea5e9';
        else if (rating !== '-') ratingColor = '#ef4444';

        const content = `
            <div class="dossier-header glass-panel" style="padding: 2rem; border-radius: 12px; border: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
                <div style="display: flex; gap: 2rem; align-items: center;">
                    <div style="width: 100px; height: 100px; border-radius: 12px; background: var(--bg-dark); display: flex; align-items: center; justify-content: center; font-size: 3rem; color: var(--text-muted);">
                        <i class="ph ph-user"></i>
                    </div>
                    <div>
                        <div style="font-size: 0.9rem; color: var(--primary); text-transform: uppercase; letter-spacing: 2px; font-weight: bold; margin-bottom: 0.3rem;">${player.playerId} • ${player.role}</div>
                        <h2 style="font-size: 2.5rem; margin: 0 0 0.5rem 0; color: #fff;">${player.nickname}</h2>
                        <div style="display: flex; gap: 1rem; color: var(--text-muted); font-size: 0.9rem;">
                            <span><i class="ph ph-mask-happy"></i> ${player.age} Años</span>
                            <span><i class="ph ph-globe-hemisphere-west"></i> ${player.country}</span>
                            <span><i class="ph ph-mouse"></i> Sens: ${player.sensitivity}</span>
                        </div>
                    </div>
                </div>
                <div style="text-align: right; background: rgba(0,0,0,0.3); padding: 1.5rem; border-radius: 12px; border: 1px solid var(--border-color);">
                    <div style="font-size: 0.9rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 0.5rem;">Player Rating</div>
                    <div style="font-size: 3.5rem; font-weight: 800; line-height: 1; color: ${ratingColor}; font-family: monospace;">${rating}</div>
                </div>
            </div>

            <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 2rem;">
                <div style="display: flex; flex-direction: column; gap: 2rem;">
                    <div>
                        <h3 style="border-bottom: 1px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 1rem; font-size: 1.2rem; display: flex; align-items: center; gap: 0.5rem;">
                            <i class="ph ph-chart-polar"></i> Scouting Report & Métricas
                        </h3>
                        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem;">
                            <div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px; border: 1px solid var(--border-color); text-align: center;">
                                <div style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase;">Combat</div>
                                <div style="font-size: 1.8rem; font-weight: bold; font-family: monospace; color: #fff; margin-top: 0.5rem;">${combat}</div>
                            </div>
                            <div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px; border: 1px solid var(--border-color); text-align: center;">
                                <div style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase;">Survival</div>
                                <div style="font-size: 1.8rem; font-weight: bold; font-family: monospace; color: #10b981; margin-top: 0.5rem;">${survive}</div>
                            </div>
                            <div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px; border: 1px solid var(--border-color); text-align: center;">
                                <div style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase;">Macro</div>
                                <div style="font-size: 1.8rem; font-weight: bold; font-family: monospace; color: #a855f7; margin-top: 0.5rem;">${macro}</div>
                            </div>
                            <div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px; border: 1px solid var(--border-color); text-align: center;">
                                <div style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase;">Impact</div>
                                <div style="font-size: 1.8rem; font-weight: bold; font-family: monospace; color: #f59e0b; margin-top: 0.5rem;">${impact}</div>
                            </div>
                        </div>
                    </div>
                    <div>
                        <h3 style="border-bottom: 1px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 1rem; font-size: 1.2rem; display: flex; align-items: center; gap: 0.5rem;"><i class="ph ph-chart-line-up"></i> Hard Stats</h3>
                        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.5rem;">
                            <div><ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.8rem;">
                                    <li style="display: flex; justify-content: space-between;"><span style="color:var(--text-muted);">K/D Ratio</span> <strong style="font-family: monospace; font-size: 1.1rem;">${player.kd_ratio || '0.00'}</strong></li>
                                    <li style="display: flex; justify-content: space-between;"><span style="color:var(--text-muted);">Damage</span> <strong style="font-family: monospace; font-size: 1.1rem;">${player.avg_damage || '0'}</strong></li>
                                    <li style="display: flex; justify-content: space-between;"><span style="color:var(--text-muted);">Headshot %</span> <strong style="font-family: monospace; font-size: 1.1rem;">${player.headshot_pct || '0'}%</strong></li>
                            </ul></div>
                            <div><ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.8rem;">
                                    <li style="display: flex; justify-content: space-between;"><span style="color:var(--text-muted);">Win Rate</span> <strong style="font-family: monospace; font-size: 1.1rem;">${player.win_rate || '0'}%</strong></li>
                                    <li style="display: flex; justify-content: space-between;"><span style="color:var(--text-muted);">Pos. Promedio</span> <strong style="font-family: monospace; font-size: 1.1rem;"># ${player.avg_position || '-'}</strong></li>
                                    <li style="display: flex; justify-content: space-between;"><span style="color:var(--text-muted);">Team Support</span> <strong style="font-family: monospace; font-size: 1.1rem;">${player.team_support || '0'}/10</strong></li>
                            </ul></div>
                        </div>
                    </div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 2rem;">
                    <div><h3 style="border-bottom: 1px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 1rem; font-size: 1.1rem;">Último Entrenamiento</h3>${trainingHtml}</div>
                    <div style="margin-top: auto; border-top: 1px solid var(--border-color); padding-top: 1.5rem; text-align: right;"><button class="btn-danger" id="delete-player-btn" data-index="${index}"><i class="ph ph-trash"></i> Eliminar Ficha</button></div>
                </div>
            </div>`;

        modalContentArea.innerHTML = content;

        document.getElementById('delete-player-btn').addEventListener('click', (e) => {
            const idx = e.currentTarget.getAttribute('data-index');
            if (confirm('ATENCIÓN: ¿Estás seguro de eliminar todo el historial y ficha de este jugador de forma permanente?')) {
                players.splice(idx, 1);
                savePlayers();
                modal.classList.remove('active');
            }
        });

        modal.classList.add('active');
    }

    closeModalBtn.addEventListener('click', () => {
        modal.classList.remove('active');
    });

    // Close on overlay click
    modal.addEventListener('click', (e) => {
        if(e.target === modal) modal.classList.remove('active');
    });

    // --- FORM SUBMISSION ---
    function handleFormSubmit(e) {
        e.preventDefault();

        // Basic Info
        const playerId = document.getElementById('playerId').value;
        const nickname = document.getElementById('nickname').value;
        const age = document.getElementById('age').value;
        const country = document.getElementById('country').value;
        const role = document.getElementById('role').value;
        const team = document.getElementById('team').value;
        const device = document.getElementById('device').value;
        const sensitivity = document.getElementById('sensitivity').value;
        const dpi_hud = document.getElementById('dpi_hud').value;
        const hours = document.getElementById('hours').value;
        const experience = document.getElementById('experience').value;
        
        // Hard Stats
        const avg_kills = parseFloat(document.getElementById('avg_kills').value) || 0;
        const avg_damage = parseFloat(document.getElementById('avg_damage').value) || 0;
        const kd_ratio = parseFloat(document.getElementById('kd_ratio').value) || 0;
        const headshot_pct = parseFloat(document.getElementById('headshot_pct').value) || 0;
        const accuracy_pct = parseFloat(document.getElementById('accuracy_pct').value) || 0;
        const survival_time = document.getElementById('survival_time').value;
        const avg_position = parseFloat(document.getElementById('avg_position').value) || 0;
        const win_rate = parseFloat(document.getElementById('win_rate').value) || 0;
        const good_nades = parseFloat(document.getElementById('good_nades').value) || 0;
        const team_support = parseFloat(document.getElementById('team_support').value) || 0;

        // Pro Evaluation (0-100)
        const rot = parseInt(document.getElementById('p-rot').value) || 50;
        const dec = parseInt(document.getElementById('p-dec').value) || 50;
        const comms = parseInt(document.getElementById('p-comms').value) || 50;
        const clutch = parseInt(document.getElementById('p-clutch').value) || 50;
        const disc = parseInt(document.getElementById('p-disc').value) || 50;

        // Feedback
        const error_mechanics = document.getElementById('error_mechanics').value;
        const error_positioning = document.getElementById('error_positioning').value;
        const error_communication = document.getElementById('error_communication').value;
        const error_rotation = document.getElementById('error_rotation').value;
        const error_timing = document.getElementById('error_timing').value;
        
        const feedback_strengths = document.getElementById('feedback_strengths').value;
        const feedback_weaknesses = document.getElementById('feedback_weaknesses').value;
        const feedback_improvements = document.getElementById('feedback_improvements').value;

        // Training
        const training_type = document.getElementById('training_type').value;
        const training_exercise = document.getElementById('training_exercise').value;
        const training_duration = document.getElementById('training_duration').value;
        const training_difficulty = document.getElementById('training_difficulty').value;
        const training_result = document.getElementById('training_result').value;

        // Scrims/VODs
        const scrim_rival = document.getElementById('scrim_rival').value;
        const scrim_map = document.getElementById('scrim_map').value;
        const scrim_result = document.getElementById('scrim_result').value;
        const scrim_macro_errors = document.getElementById('scrim_macro_errors').value;
        const scrim_our_strategy = document.getElementById('scrim_our_strategy').value;
        const scrim_rival_strategy = document.getElementById('scrim_rival_strategy').value;
        const vod_link = document.getElementById('vod_link').value;
        const vod_timestamp = document.getElementById('vod_timestamp').value;
        const vod_error_type = document.getElementById('vod_error_type').value;
        const vod_comment = document.getElementById('vod_comment').value;

        // CALCULATE RATINGS
        /* 
           Combat Score: Based on K/D (max ~4.0), DMG (max ~1500), HS% (max 80%) 
           Normalized to 100 points
        */
        let normKd = Math.min((kd_ratio / 4.0) * 100, 100);
        let normDmg = Math.min((avg_damage / 1500) * 100, 100);
        let normHs = Math.min((headshot_pct / 80) * 100, 100);
        const combatScore = (normKd * 0.4) + (normDmg * 0.4) + (normHs * 0.2);

        /* Survival Score: Win Rate + reverse Avg Position */
        let normPos = Math.max(0, 100 - (avg_position * 5)); // Lower is better (1st = 95)
        const survivalScore = (win_rate * 0.6) + (normPos * 0.4);

        /* Subjective / Macro Score */
        const macroScore = (rot * 0.3) + (dec * 0.3) + (comms * 0.2) + (clutch * 0.2);

        /* Team Impact */
        const impactScore = (team_support * 10 * 0.6) + (disc * 0.4);

        /* GLOBAL PLAYER RATING (out of 10.0) */
        // Combat(35%), Macro(30%), Impact(20%), Survival(15%)
        const globalRating = ((combatScore * 0.35) + (macroScore * 0.3) + (impactScore * 0.2) + (survivalScore * 0.15)) / 10;
        const finalRating = parseFloat(globalRating.toFixed(2));

        const playerData = {      
            playerId, nickname, age, country, role, team, device, sensitivity, dpi_hud, hours, experience,
            avg_kills, avg_damage, kd_ratio, headshot_pct, accuracy_pct, survival_time, avg_position,
            win_rate, good_nades, team_support,
            proEval: { rot, dec, comms, clutch, disc },
            ratings: {
                combatScore: combatScore.toFixed(0),
                survivalScore: survivalScore.toFixed(0),
                macroScore: macroScore.toFixed(0),
                impactScore: impactScore.toFixed(0),
                playerRating: finalRating
            },
            error_mechanics, error_positioning, error_communication, error_rotation, error_timing,
            feedback_strengths, feedback_weaknesses, feedback_improvements,
            training_type, training_exercise, training_duration, training_difficulty, training_result,
            scrim_rival, scrim_map, scrim_result, scrim_macro_errors, scrim_our_strategy, scrim_rival_strategy,
            vod_link, vod_timestamp, vod_error_type, vod_comment
        };

        const editingIndex = playerForm.dataset.editingIndex;
        if (editingIndex !== undefined && editingIndex !== '') {
            players[editingIndex] = playerData;
            delete playerForm.dataset.editingIndex; // Clear editing state
        } else {
            players.push(playerData);
        }
        
        savePlayers();
        playerForm.reset();
        
        // Reset Tabs
        currentTabIndex = 0;
        updateTabs();

        // Switch back to dashboard
        navItems[0].click(); 
    }

    playerForm.addEventListener('submit', handleFormSubmit);

    // Filtering listeners
    searchInput.addEventListener('input', renderPlayers);
    roleFilter.addEventListener('change', renderPlayers);

    // Initial Bootstrap
    updateTabs();
    renderPlayers();

    // ==============================================================
    // TACTICAL BOARD LOGIC
    // ==============================================================
    const canvas = document.getElementById('tactical-canvas');
    if (!canvas) return; // Guard clause if canvas doesn't exist
    const ctx = canvas.getContext('2d');
    const canvasWrapper = document.getElementById('canvas-wrapper');
    const boardBg = document.getElementById('board-bg');
    const canvasPlaceholder = document.getElementById('canvas-placeholder');
    
    // Tools UI
    const toolBtns = document.querySelectorAll('.tool-btn');
    const colorBtns = document.querySelectorAll('.color-btn');
    const strokeWidthInput = document.getElementById('stroke-width');
    const clearBoardBtn = document.getElementById('clear-board-btn');
    const saveBoardBtn = document.getElementById('save-board-btn');
    const saveJsonBtn = document.getElementById('save-json-btn');
    const jsonUploadInput = document.getElementById('json-upload');
    const mapUploadInput = document.getElementById('map-upload');
    const mapSelector = document.getElementById('map-selector');
    const customMapBtn = document.getElementById('custom-map-btn');
    const undoBtn = document.getElementById('undo-btn');
    const stampBtns = document.querySelectorAll('.stamp-btn');
    const coordDisplay = document.getElementById('coordDisplay');

    // Engine State
    let gameState = {
        map: '',
        objects: [] // array of vector objects
    };
    
    // Drawing UI State
    let isDrawing = false;
    let currentTool = 'brush'; // 'brush', 'line', 'arrow', 'circle', 'rect', 'eraser', 'text', 'stamp'
    let strokeColor = '#ef4444';
    let strokeWidth = 4;
    let startX = 0;
    let startY = 0;
    
    let currentPath = []; // For freehand brush drawing
    let previewShape = null; // Stored shape while dragging mouse
    
    let undoStack = []; // stores clones of gameState.objects
    let currentStamp = '';

    // Resize canvas properly based on wrapper size
    function resizeCanvas() {
        const rect = canvasWrapper.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;
        renderEngine();
    }

    // Call resize initially and on window resize
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Tools Switching
    toolBtns.forEach(btn => {
        if (btn.id === 'undo-btn' || btn.classList.contains('stamp-btn')) return; // Handled separately
        btn.addEventListener('click', () => {
            toolBtns.forEach(b => {
                if(b.id !== 'undo-btn') b.classList.remove('active');
            });
            btn.classList.add('active');
            currentTool = btn.dataset.tool;
        });
    });

    // Stamp Switching
    stampBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            toolBtns.forEach(b => {
                if(b.id !== 'undo-btn') b.classList.remove('active');
            });
            btn.classList.add('active');
            currentTool = 'stamp';
            currentStamp = btn.dataset.stamp;
        });
    });

    // Vector Engine Methods
    function saveState() {
        // Deep clone current objects using JSON parse/stringify
        undoStack.push(JSON.parse(JSON.stringify(gameState.objects)));
        if (undoStack.length > 30) undoStack.shift(); // Limit memory
    }

    undoBtn.addEventListener('click', () => {
        if (undoStack.length > 0) {
            gameState.objects = undoStack.pop();
            renderEngine();
        } else {
            gameState.objects = [];
            renderEngine();
        }
    });

    // ----------------------------------------------------
    // RENDER LOOP
    // ----------------------------------------------------
    function renderEngine() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Draw established objects
        gameState.objects.forEach(obj => {
            drawObject(ctx, obj);
        });

        // Draw floating preview shape if currently dragged
        if (isDrawing && previewShape) {
            drawObject(ctx, previewShape);
        }
    }

    function drawObject(context, obj) {
        context.lineWidth = obj.width || 4;
        context.strokeStyle = obj.color || '#fff';
        context.fillStyle = obj.color || '#fff';
        
        // Handle transparency for zones if fillOpacity exists
        const origAlpha = context.globalAlpha;
        if (obj.fillOpacity) {
            context.fillStyle = obj.color;
            context.globalAlpha = obj.fillOpacity;
        }

        context.beginPath();

        if (obj.type === 'brush' && obj.points && obj.points.length > 0) {
            context.moveTo(obj.points[0].x, obj.points[0].y);
            for(let i=1; i<obj.points.length; i++){
                context.lineTo(obj.points[i].x, obj.points[i].y);
            }
            context.stroke();
        } 
        else if (obj.type === 'line') {
            context.moveTo(obj.startX, obj.startY);
            context.lineTo(obj.endX, obj.endY);
            context.stroke();
        }
        else if (obj.type === 'arrow') {
            drawArrow(context, obj.startX, obj.startY, obj.endX, obj.endY);
        }
        else if (obj.type === 'circle') {
            context.arc(obj.startX, obj.startY, obj.radius, 0, 2 * Math.PI);
            context.stroke();
            if (obj.fillOpacity) context.fill();
        }
        else if (obj.type === 'rect') {
            context.rect(obj.startX, obj.startY, obj.w, obj.h);
            context.stroke();
            if (obj.fillOpacity) context.fill();
        }
        else if (obj.type === 'text') {
            context.font = `bold ${Math.max(16, (obj.width||4) * 4)}px Inter`;
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.fillText(obj.text, obj.x, obj.y);
            // Draw a tiny bounding stroke for readability
            context.lineWidth = 1;
            context.strokeStyle = "#000";
            context.strokeText(obj.text, obj.x, obj.y);
        }
        else if (obj.type === 'stamp') {
            context.font = `bold ${Math.max(16, (obj.width||4) * 6)}px Inter`;
            context.textAlign = "center";
            context.textBaseline = "middle";
            
            if (obj.stamp.startsWith('P')) {
                // Player Circle Token
                context.beginPath();
                context.arc(obj.x, obj.y, Math.max(12, (obj.width||4) * 4), 0, 2 * Math.PI);
                context.globalAlpha = 1;
                context.fill();
                context.fillStyle = '#020617';
                context.fillText(obj.stamp.replace('P', ''), obj.x, obj.y + 1);
            } else {
                let iconChar = '❌';
                switch(obj.stamp) {
                    case 'Enemy': iconChar = '❌'; break;
                    case 'Gnade': iconChar = '💣'; break;
                    case 'Flash': iconChar = '⚡'; break;
                    case 'Smoke': iconChar = '☁️'; break;
                    case 'Sniper': iconChar = '🎯'; break;
                    case 'Vehicle': iconChar = '🚗'; break;
                    case 'Loot': iconChar = '📦'; break;
                    case 'Drop': iconChar = '🪂'; break;
                    case 'Tower': iconChar = '🗼'; break;
                }
                context.fillText(iconChar, obj.x, obj.y);
            }
        }
        
        context.globalAlpha = origAlpha; // Reset opacity
    }

    // ----------------------------------------------------
    // MOUSE INTERACTION LOGIC
    // ----------------------------------------------------
    function getMousePos(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: Math.round(e.clientX - rect.left),
            y: Math.round(e.clientY - rect.top)
        };
    }

    function startPosition(e) {
        if (e.target.id === 'undo-btn' || e.target.closest('.tactics-tools')) return;
        
        const pos = getMousePos(e);
        startX = pos.x;
        startY = pos.y;
        
        if (currentTool === 'text') {
            const txt = prompt("Ingresa el texto para el mapa:");
            if (txt) {
                saveState();
                gameState.objects.push({
                    type: 'text', text: txt, x: pos.x, y: pos.y, color: strokeColor, width: strokeWidth
                });
                renderEngine();
            }
            return;
        }

        if (currentTool === 'stamp') {
            saveState();
            gameState.objects.push({
                type: 'stamp', stamp: currentStamp, x: pos.x, y: pos.y, color: strokeColor, width: strokeWidth
            });
            renderEngine();
            return;
        }

        if (currentTool === 'eraser') {
            // Eraser logic will be checking distance from objects in future iterations. 
            // For now, it will simply clear the entire board to match current functionality, 
            // OR we can make it an 'undo' alias. Let's make it clear objects near the click.
            saveState();
            // Simple spatial erase: remove objects whose startX / Y or points match closely
            const ERASE_RADIUS = strokeWidth * 5;
            gameState.objects = gameState.objects.filter(obj => {
                let ox = obj.x || obj.startX || (obj.points && obj.points[0] ? obj.points[0].x : -999);
                let oy = obj.y || obj.startY || (obj.points && obj.points[0] ? obj.points[0].y : -999);
                const dist = Math.sqrt(Math.pow(pos.x - ox, 2) + Math.pow(pos.y - oy, 2));
                return dist > ERASE_RADIUS;
            });
            renderEngine();
            return;
        }

        isDrawing = true;
        saveState();
        currentPath = [{x: startX, y: startY}];
        previewShape = null;
    }

    function endPosition(e) {
        if (!isDrawing) return;
        isDrawing = false;
        
        if (currentTool === 'brush') {
            if (currentPath.length > 1) {
                gameState.objects.push({
                    type: 'brush', points: [...currentPath], color: strokeColor, width: strokeWidth
                });
            }
        } else if (previewShape) {
            gameState.objects.push({...previewShape});
        }
        
        currentPath = [];
        previewShape = null;
        renderEngine();
    }

    function draw(e) {
        const pos = getMousePos(e);
        coordDisplay.textContent = `X: ${pos.x}, Y: ${pos.y}`;
        
        if (!isDrawing) return;

        if (currentTool === 'brush') {
            currentPath.push({x: pos.x, y: pos.y});
            previewShape = { type: 'brush', points: currentPath, color: strokeColor, width: strokeWidth };
        } else if (currentTool === 'line') {
            previewShape = { type: 'line', startX, startY, endX: pos.x, endY: pos.y, color: strokeColor, width: strokeWidth };
        } else if (currentTool === 'arrow') {
            previewShape = { type: 'arrow', startX, startY, endX: pos.x, endY: pos.y, color: strokeColor, width: strokeWidth };
        } else if (currentTool === 'rect') {
            previewShape = { type: 'rect', startX, startY, w: pos.x - startX, h: pos.y - startY, color: strokeColor, width: strokeWidth, fillOpacity: 0.2 };
        } else if (currentTool === 'circle') {
            const radius = Math.sqrt(Math.pow(pos.x - startX, 2) + Math.pow(pos.y - startY, 2));
            previewShape = { type: 'circle', startX, startY, radius: radius, color: strokeColor, width: strokeWidth, fillOpacity: 0.2 };
        }
        
        renderEngine();
    }

    function drawArrow(context, fromx, fromy, tox, toy) {
        var headlen = strokeWidth * 3; // length of head in pixels
        var dx = tox - fromx;
        var dy = toy - fromy;
        var angle = Math.atan2(dy, dx);
        
        context.beginPath();
        context.moveTo(fromx, fromy);
        context.lineTo(tox, toy);
        context.stroke();
        
        context.beginPath();
        // Arrow head
        context.moveTo(tox, toy);
        context.lineTo(tox - headlen * Math.cos(angle - Math.PI / 6), toy - headlen * Math.sin(angle - Math.PI / 6));
        context.lineTo(tox - headlen * Math.cos(angle + Math.PI / 6), toy - headlen * Math.sin(angle + Math.PI / 6));
        context.lineTo(tox, toy);
        context.lineTo(tox - headlen * Math.cos(angle - Math.PI / 6), toy - headlen * Math.sin(angle - Math.PI / 6));
        context.fillStyle = strokeColor;
        context.fill();
        context.stroke();
    }

    // Canvas Events
    canvas.addEventListener('mousedown', startPosition);
    canvas.addEventListener('mouseup', endPosition);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseout', endPosition);

    // Color Switching
    colorBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            colorBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            strokeColor = btn.dataset.color;
        });
    });

    strokeWidthInput.addEventListener('input', (e) => {
        strokeWidth = e.target.value;
    });

    // Clear Board
    clearBoardBtn.addEventListener('click', () => {
        saveState();
        gameState.objects = [];
        renderEngine();
    });

    // Image Export (Merged)
    saveBoardBtn.addEventListener('click', () => {
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = canvas.width;
        exportCanvas.height = canvas.height;
        const eCtx = exportCanvas.getContext('2d');
        
        eCtx.fillStyle = '#0f172a';
        eCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

        if (boardBg.style.display !== 'none' && boardBg.src) {
            const img = boardBg;
            const imgRatio = img.naturalWidth / img.naturalHeight;
            const canvasRatio = exportCanvas.width / exportCanvas.height;
            let drawWidth, drawHeight, offsetX = 0, offsetY = 0;
            
            if (imgRatio > canvasRatio) {
                drawWidth = exportCanvas.width;
                drawHeight = exportCanvas.width / imgRatio;
                offsetY = (exportCanvas.height - drawHeight) / 2;
            } else {
                drawHeight = exportCanvas.height;
                drawWidth = exportCanvas.height * imgRatio;
                offsetX = (exportCanvas.width - drawWidth) / 2;
            }
            eCtx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
        }

        eCtx.drawImage(canvas, 0, 0);

        const link = document.createElement('a');
        link.download = `tactica_${new Date().getTime()}.png`;
        link.href = exportCanvas.toDataURL('image/png');
        link.click();
    });

    // JSON Export Stringifier
    saveJsonBtn.addEventListener('click', () => {
        gameState.title = `Estrategia_${new Date().toISOString().split('T')[0]}`;
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(gameState));
        const a = document.createElement('a');
        a.href = dataStr;
        a.download = gameState.title + ".json";
        a.click();
    });

    // JSON Import
    jsonUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const jsonObj = JSON.parse(event.target.result);
                if (jsonObj && jsonObj.objects) {
                    saveState();
                    gameState = jsonObj;
                    // If the strategy has a specific map, update UI dropdown to match
                    if (gameState.mapUrl) {
                        mapSelector.value = gameState.mapUrl;
                        boardBg.src = gameState.mapUrl;
                        boardBg.style.display = 'block';
                        canvasPlaceholder.style.display = 'none';
                        canvasWrapper.classList.add('has-image');
                    }
                    renderEngine();
                }
            } catch (err) {
                alert("El archivo JSON no es válido o está corrupto.");
            }
        };
        reader.readAsText(file);
    });

    // Custom Map Uploader Logic
    mapUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                boardBg.src = event.target.result;
                boardBg.style.display = 'block';
                canvasPlaceholder.style.display = 'none';
                canvasWrapper.classList.add('has-image');
                resizeCanvas();
            };
            reader.readAsDataURL(file);
        }
    });

    // Dropdown Map Selector Logic
    mapSelector.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'custom') {
            customMapBtn.style.display = 'flex';
            boardBg.style.display = 'none';
            canvasPlaceholder.style.display = 'block';
            canvasWrapper.classList.remove('has-image');
        } else if (val !== '') {
            customMapBtn.style.display = 'none';
            boardBg.src = val;
            
            // Fix CORS issue for external maps drawing to canvas
            boardBg.crossOrigin = "Anonymous"; 
            
            boardBg.style.display = 'block';
            canvasPlaceholder.style.display = 'none';
            canvasWrapper.classList.add('has-image');
            gameState.mapUrl = val; // Store in JSON state
            boardBg.onload = () => resizeCanvas();
        } else {
            customMapBtn.style.display = 'none';
            boardBg.style.display = 'none';
            boardBg.src = '';
            gameState.mapUrl = ''; 
            canvasPlaceholder.style.display = 'block';
            canvasWrapper.classList.remove('has-image');
        }
    });

    // ==============================================================
    // TEAM SCRIMS & ANALYTICS LOGIC
    // ==============================================================
    let teamScrims = JSON.parse(localStorage.getItem('coachingTeamScrims')) || [];
    
    const teamScrimForm = document.getElementById('team-scrim-form');
    const tScrimsList = document.getElementById('team-scrims-list');
    const tRivalsList = document.getElementById('rivals-scouting-list');
    const tMomentumEl = document.getElementById('team-momentum');
    const tAvgRotEl = document.getElementById('team-avg-rot');
    const tTpRateEl = document.getElementById('team-tp-rate');

    function saveTeamScrims() {
        localStorage.setItem('coachingTeamScrims', JSON.stringify(teamScrims));
        renderTeamScrims();
    }

    if (teamScrimForm) {
        teamScrimForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const newScrim = {
                id: Date.now().toString(),
                date: document.getElementById('t-scrim-date').value,
                map: document.getElementById('t-scrim-map').value,
                rival: document.getElementById('t-scrim-rival').value.trim(),
                placement: parseInt(document.getElementById('t-scrim-placement').value),
                kills: parseInt(document.getElementById('t-scrim-kills').value) || 0,
                rotTime: document.getElementById('t-scrim-rot-time').value || '-',
                tpSuccess: parseInt(document.getElementById('t-scrim-tp-success').value) || 0,
                tpAttempts: parseInt(document.getElementById('t-scrim-tp-attempts').value) || 0
            };
            teamScrims.unshift(newScrim); // Add to beginning
            saveTeamScrims();
            teamScrimForm.reset();
        });
    }

    function renderTeamScrims() {
        if (!tScrimsList) return;

        // 1. Render Table (Max 10)
        tScrimsList.innerHTML = '';
        if (teamScrims.length === 0) {
            tScrimsList.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--text-muted);">Sin datos registrados.</td></tr>`;
        } else {
            teamScrims.slice(0, 10).forEach(scrim => {
                const tr = document.createElement('tr');
                const topColor = scrim.placement <= 3 ? '#10b981' : (scrim.placement <= 10 ? '#f59e0b' : '#ef4444');
                tr.innerHTML = `
                    <td>${scrim.date}</td>
                    <td>${scrim.map}</td>
                    <td style="color: ${topColor}; font-weight: bold;">#${scrim.placement}</td>
                    <td>${scrim.kills}</td>
                    <td><button class="t-btn btn-del-scrim" data-id="${scrim.id}" title="Eliminar"><i class="ph ph-trash"></i></button></td>
                `;
                tScrimsList.appendChild(tr);
            });
            
            // Delete buttons
            document.querySelectorAll('.btn-del-scrim').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    if (confirm('¿Eliminar esta partida del historial?')) {
                        const id = e.currentTarget.dataset.id;
                        teamScrims = teamScrims.filter(s => s.id !== id);
                        saveTeamScrims();
                    }
                });
            });
        }

        // 2. Render Rivals Scouting Database
        tRivalsList.innerHTML = '';
        const rivalStats = {};
        for (const scrim of teamScrims) {
            if (!scrim.rival) continue;
            const r = scrim.rival.toUpperCase();
            if (!rivalStats[r]) rivalStats[r] = { name: r, encounters: 0, avgPlacementUs: 0 };
            rivalStats[r].encounters++;
            rivalStats[r].avgPlacementUs += scrim.placement;
        }

        const sortedRivals = Object.values(rivalStats).sort((a,b) => b.encounters - a.encounters);
        if (sortedRivals.length === 0) {
            tRivalsList.innerHTML = `<div style="text-align:center; color: var(--text-muted); font-size: 0.9rem;">Sin datos de rivales.</div>`;
        } else {
            sortedRivals.slice(0, 5).forEach(rival => {
                const avgPos = (rival.avgPlacementUs / rival.encounters).toFixed(1);
                tRivalsList.innerHTML += `
                    <div style="background: rgba(0,0,0,0.2); border: 1px solid var(--border-color); padding: 0.8rem; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-weight: bold; color: #fff;">${rival.name}</div>
                            <div style="font-size: 0.8rem; color: var(--text-muted);">Enfrentamientos: ${rival.encounters}</div>
                        </div>
                        <div style="text-align: right;">
                            <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">Nuestro Avg Top</div>
                            <div style="font-weight: bold; font-family: monospace; color: var(--primary);">${avgPos}</div>
                        </div>
                    </div>
                `;
            });
        }

        // 3. Calculate KPIs
        if (teamScrims.length > 0) {
            const last5 = teamScrims.slice(0, 5);
            const avgPosLast5 = last5.reduce((acc, curr) => acc + curr.placement, 0) / last5.length;
            let momentum = 'Estable';
            let mColor = '#f59e0b';
            if (avgPosLast5 <= 5) { momentum = 'Fuego 🔥'; mColor = '#10b981'; }
            else if (avgPosLast5 >= 15) { momentum = 'Frío ❄️'; mColor = '#ef4444'; }
            tMomentumEl.innerText = momentum;
            tMomentumEl.style.color = mColor;

            let totalSuccess = 0, totalAttempts = 0;
            for(const s of teamScrims) {
                totalSuccess += (s.tpSuccess || 0);
                totalAttempts += (s.tpAttempts || 0);
            }
            if (totalAttempts > 0) {
                const rate = Math.round((totalSuccess / totalAttempts) * 100);
                tTpRateEl.innerText = rate + '%';
                tTpRateEl.style.color = rate > 60 ? '#10b981' : (rate < 40 ? '#ef4444' : '#f59e0b');
            } else {
                tTpRateEl.innerText = '--%';
            }

            const recentRot = last5.find(s => s.rotTime && s.rotTime !== '-');
            tAvgRotEl.innerText = recentRot ? recentRot.rotTime : '--';

        } else {
            tMomentumEl.innerText = '--';
            tAvgRotEl.innerText = '--';
            tTpRateEl.innerText = '--%';
        }
    }

    renderTeamScrims();
});
