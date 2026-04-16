/**
 * Sensitivity Analysis - Main UI Controller
 * Handles user input, solves LP problem, and displays sensitivity analysis results.
 */

// Global State
let numVars = 2;
let showFractions = false;
let currentSolver = null;

// DOM Elements
const objectiveInputs = document.getElementById('objective-inputs');
const constraintsContainer = document.getElementById('constraints-container');
const solveBtn = document.getElementById('solve-btn');
const generateBtn = document.getElementById('generate-btn');
const clearBtn = document.getElementById('clear-btn');
const addVarBtn = document.getElementById('add-var-btn');
const removeVarBtn = document.getElementById('remove-var-btn');
const addConstraintBtn = document.getElementById('add-constraint-btn');
const removeConstraintBtn = document.getElementById('remove-constraint-btn');
const toggleFormatBtn = document.getElementById('toggle-format-btn');
const inputSection = document.getElementById('input-section');
const visualizationSection = document.getElementById('visualization-section');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeInputs();
    setupEventListeners();
});

function initializeInputs() {
    rebuildObjectiveInputs();
    rebuildConstraintInputs();
}

function setupEventListeners() {
    solveBtn.addEventListener('click', solveAndAnalyze);
    generateBtn.addEventListener('click', generateRandomProblem);
    clearBtn.addEventListener('click', clearProblem);
    addVarBtn.addEventListener('click', () => changeVarCount(1));
    removeVarBtn.addEventListener('click', () => changeVarCount(-1));
    addConstraintBtn.addEventListener('click', addConstraint);
    removeConstraintBtn.addEventListener('click', removeConstraint);
    toggleFormatBtn.addEventListener('click', toggleFormat);
}

function rebuildObjectiveInputs() {
    let html = '';
    for (let i = 1; i <= numVars; i++) {
        html += `
            <div class="term">
                <input type="number" value="${Math.floor(Math.random() * 6) + 1}" class="coeff-input" data-var="x${i}" />
                <span>x<sub>${i}</sub></span>
            </div>
        `;
        if (i < numVars) {
            html += '<span class="operator">+</span>';
        }
    }
    objectiveInputs.innerHTML = html;
}

function rebuildConstraintInputs() {
    const constraintRows = constraintsContainer.querySelectorAll('.constraint-row');
    constraintRows.forEach(row => {
        const currentTerms = row.querySelectorAll('.term');
        const currentValues = Array.from(currentTerms).map(t => t.querySelector('input').value);
        const inequality = row.querySelector('.inequality-select').value;
        const rhs = row.querySelector('.rhs-input').value;

        let html = '';
        for (let i = 1; i <= numVars; i++) {
            const value = currentValues[i - 1] !== undefined ? currentValues[i - 1] : Math.floor(Math.random() * 4);
            html += `
                <div class="term">
                    <input type="number" value="${value}" class="coeff-input" />
                    <span>x<sub>${i}</sub></span>
                </div>
            `;
            if (i < numVars) {
                html += '<span class="operator">+</span>';
            }
        }
        html += `
            <select class="inequality-select">
                <option value="<=" ${inequality === '<=' ? 'selected' : ''}>≤</option>
                <option value=">=" ${inequality === '>=' ? 'selected' : ''}>≥</option>
                <option value="=" ${inequality === '=' ? 'selected' : ''}>=</option>
            </select>
            <input type="number" value="${rhs}" class="rhs-input" />
        `;
        row.innerHTML = html;
    });
}

function changeVarCount(delta) {
    const newCount = numVars + delta;
    if (newCount >= 1 && newCount <= 10) {
        numVars = newCount;
        rebuildObjectiveInputs();
        rebuildConstraintInputs();
        updateNonNegativityLabel();
    }
}

function updateNonNegativityLabel() {
    const label = document.querySelector('.non-negativity-label');
    if (label) {
        let vars = [];
        for (let i = 1; i <= numVars; i++) {
            vars.push(`x<sub>${i}</sub>`);
        }
        label.innerHTML = vars.join(', ') + ', ... &ge; 0';
    }
}

function addConstraint() {
    const constraintRow = document.createElement('div');
    constraintRow.className = 'constraint-row';

    let html = '';
    for (let i = 1; i <= numVars; i++) {
        html += `
            <div class="term">
                <input type="number" value="${Math.floor(Math.random() * 4)}" class="coeff-input" />
                <span>x<sub>${i}</sub></span>
            </div>
        `;
        if (i < numVars) {
            html += '<span class="operator">+</span>';
        }
    }
    html += `
        <select class="inequality-select">
            <option value="<=">≤</option>
            <option value=">=">≥</option>
            <option value="=">=</option>
        </select>
        <input type="number" value="${Math.floor(Math.random() * 16) + 5}" class="rhs-input" />
    `;
    constraintRow.innerHTML = html;
    constraintsContainer.appendChild(constraintRow);
}

function removeConstraint() {
    const rows = constraintsContainer.querySelectorAll('.constraint-row');
    if (rows.length > 1) {
        rows[rows.length - 1].remove();
    }
}

function generateRandomProblem() {
    numVars = 2;
    const problem = SimplexSolver.generateRandomProblem(numVars);

    // Set objective
    const objInputs = objectiveInputs.querySelectorAll('.coeff-input');
    if (objInputs.length !== numVars) {
        rebuildObjectiveInputs();
    }
    objectiveInputs.querySelectorAll('.coeff-input').forEach((input, i) => {
        input.value = problem.objective[i];
    });

    // Clear and set constraints
    constraintsContainer.innerHTML = '';
    problem.constraints.forEach(c => {
        const row = document.createElement('div');
        row.className = 'constraint-row';

        let html = '';
        for (let i = 1; i <= numVars; i++) {
            html += `
                <div class="term">
                    <input type="number" value="${c.coeffs[i - 1]}" class="coeff-input" />
                    <span>x<sub>${i}</sub></span>
                </div>
            `;
            if (i < numVars) {
                html += '<span class="operator">+</span>';
            }
        }
        html += `
            <select class="inequality-select">
                <option value="<=" ${c.type === '<=' ? 'selected' : ''}>≤</option>
                <option value=">=" ${c.type === '>=' ? 'selected' : ''}>≥</option>
                <option value="=" ${c.type === '=' ? 'selected' : ''}>=</option>
            </select>
            <input type="number" value="${c.rhs}" class="rhs-input" />
        `;
        row.innerHTML = html;
        constraintsContainer.appendChild(row);
    });
}

function clearProblem() {
    numVars = 2;
    rebuildObjectiveInputs();
    constraintsContainer.innerHTML = '';
    addConstraint();
    addConstraint();
    addConstraint();
    visualizationSection.classList.add('hidden');
    toggleFormatBtn.classList.add('hidden');
}

function getProblemData() {
    // Get objective coefficients
    const objective = [];
    objectiveInputs.querySelectorAll('.coeff-input').forEach(input => {
        objective.push(parseFloat(input.value) || 0);
    });

    // Get constraints
    const constraints = [];
    constraintsContainer.querySelectorAll('.constraint-row').forEach(row => {
        const coeffs = [];
        row.querySelectorAll('.coeff-input').forEach(input => {
            coeffs.push(parseFloat(input.value) || 0);
        });
        const type = row.querySelector('.inequality-select').value;
        const rhs = parseFloat(row.querySelector('.rhs-input').value) || 0;
        constraints.push({ coeffs, type, rhs });
    });

    return { objective, constraints };
}

function solveAndAnalyze() {
    const { objective, constraints } = getProblemData();

    // Solve using Simplex
    currentSolver = new SimplexSolver(objective, constraints);
    currentSolver.objective = objective;
    currentSolver.solve();

    if (currentSolver.status !== 'Optimal Solution Found') {
        alert('Could not find optimal solution: ' + currentSolver.status);
        return;
    }

    // Show visualization section
    visualizationSection.classList.remove('hidden');
    toggleFormatBtn.classList.remove('hidden');

    // Perform sensitivity analysis
    const analyzer = new SensitivityAnalysis(currentSolver);

    // Display results
    displaySolution(currentSolver);
    displayFinalTableau(currentSolver);
    displayShadowPrices(analyzer.getShadowPrices());
    displayRangeOfOptimality(analyzer.getRangeOfOptimality());
    displayRangeOfFeasibility(analyzer.getRangeOfFeasibility());
    displayMatrixComponents(analyzer.getMatrixComponents());

    // Scroll to results
    visualizationSection.scrollIntoView({ behavior: 'smooth' });
}

function displaySolution(solver) {
    const container = document.getElementById('solution-details');
    const finalTableau = solver.tableau;
    const rhsCol = finalTableau[0].length - 1;

    let html = '<div class="sensitivity-matrix-display">';

    // Get Z value
    const zValue = finalTableau[0][rhsCol].v;
    html += `
        <div class="sensitivity-matrix-item">
            <h5>Optimal Z</h5>
            <div style="font-size: 1.5rem; font-weight: 700; color: var(--accent-color);">
                ${formatValue(zValue)}
            </div>
        </div>
    `;

    // Get variable values
    for (let j = 0; j < solver.numVars; j++) {
        const varName = `x${j + 1}`;
        let value = 0;

        for (let i = 0; i < solver.numConstraints; i++) {
            if (solver.basicVars[i] === j) {
                value = finalTableau[i + 1][rhsCol].v;
                break;
            }
        }

        html += `
            <div class="sensitivity-matrix-item">
                <h5>${varName}</h5>
                <div style="font-size: 1.3rem; font-weight: 600;">
                    ${formatValue(value)}
                </div>
            </div>
        `;
    }

    html += '</div>';
    container.innerHTML = html;
}

function displayFinalTableau(solver) {
    const container = document.getElementById('final-table-content');
    const tableau = solver.tableau;
    const colHeaders = solver.colHeaders;
    const rowHeaders = solver.rowHeaders;

    let html = '<table>';
    html += '<tr><th>Basic</th>';
    colHeaders.forEach(h => {
        html += `<th>${formatSubscript(h)}</th>`;
    });
    html += '</tr>';

    tableau.forEach((row, i) => {
        html += `<tr><td><strong>${formatSubscript(rowHeaders[i])}</strong></td>`;
        row.forEach(cell => {
            const val = cell.v !== undefined ? cell.v : cell;
            html += `<td>${formatValue(val)}</td>`;
        });
        html += '</tr>';
    });

    html += '</table>';
    container.innerHTML = html;
}

function displayShadowPrices(shadowPrices) {
    const container = document.getElementById('shadow-prices-content');

    let html = '<table>';
    html += '<tr><th>Constraint</th><th>Shadow Price</th><th>Interpretation</th></tr>';

    shadowPrices.forEach(sp => {
        const interpretation = sp.shadowPrice === 0
            ? 'Non-binding constraint'
            : `Z changes by ${formatValue(sp.shadowPrice)} per unit increase in RHS`;

        html += `
            <tr>
                <td>${sp.constraint}</td>
                <td style="font-weight: 600; color: ${sp.shadowPrice !== 0 ? 'var(--accent-color)' : 'var(--text-muted)'}">
                    ${formatValue(sp.shadowPrice)}
                </td>
                <td style="font-size: 0.9rem; color: var(--text-muted)">${interpretation}</td>
            </tr>
        `;
    });

    html += '</table>';
    container.innerHTML = html;
}

function displayRangeOfOptimality(ranges) {
    const container = document.getElementById('optimality-range-content');

    let html = '<table>';
    html += '<tr><th>Variable</th><th>Current c<sub>j</sub></th><th>Lower Bound</th><th>Upper Bound</th></tr>';

    ranges.forEach(r => {
        html += `
            <tr>
                <td>${formatSubscript(r.variable)}</td>
                <td>${formatValue(r.current)}</td>
                <td>${r.lower === -Infinity ? '-∞' : formatValue(r.lower)}</td>
                <td>${r.upper === Infinity ? '+∞' : formatValue(r.upper)}</td>
            </tr>
        `;
    });

    html += '</table>';
    container.innerHTML = html;
}

function displayRangeOfFeasibility(ranges) {
    const container = document.getElementById('feasibility-range-content');

    let html = '<table>';
    html += '<tr><th>Constraint</th><th>Current b<sub>i</sub></th><th>Lower Bound</th><th>Upper Bound</th></tr>';

    ranges.forEach(r => {
        html += `
            <tr>
                <td>${r.constraint}</td>
                <td>${formatValue(r.current)}</td>
                <td>${r.lower === -Infinity ? '-∞' : formatValue(r.lower)}</td>
                <td>${r.upper === Infinity ? '+∞' : formatValue(r.upper)}</td>
            </tr>
        `;
    });

    html += '</table>';
    container.innerHTML = html;
}

function displayMatrixComponents(components) {
    const container = document.getElementById('matrix-components-content');

    let html = '<div class="sensitivity-matrix-display">';

    // Reduced Costs
    html += `
        <div class="sensitivity-matrix-item" style="grid-column: span 2;">
            <h5>C<sub>B</sub>B<sup>-1</sup>A - C (Reduced Costs)</h5>
            <div>[${components.reducedCosts.map(v => formatValue(v)).join(', ')}]</div>
        </div>
    `;

    // Shadow Prices
    html += `
        <div class="sensitivity-matrix-item" style="grid-column: span 2;">
            <h5>C<sub>B</sub>B<sup>-1</sup> (Shadow Prices)</h5>
            <div>[${components.shadowPrices.map(v => formatValue(v)).join(', ')}]</div>
        </div>
    `;

    // B^-1 * b
    html += `
        <div class="sensitivity-matrix-item" style="grid-column: span 2;">
            <h5>B<sup>-1</sup>b (Solution Values)</h5>
            <div>[${components.B_inv_b.map(v => formatValue(v)).join(', ')}]</div>
        </div>
    `;

    html += '</div>';

    // B^-1 Matrix
    html += '<h5 style="margin-top: 1rem; color: var(--text-muted);">B<sup>-1</sup> Matrix:</h5>';
    html += '<table>';
    components.B_inv.forEach(row => {
        html += '<tr>';
        row.forEach(cell => {
            html += `<td>${formatValue(cell)}</td>`;
        });
        html += '</tr>';
    });
    html += '</table>';

    container.innerHTML = html;
}

function formatValue(val) {
    if (val === undefined || val === null) return '0';
    if (typeof val === 'object' && 'v' in val) val = val.v;

    if (showFractions) {
        return toFraction(val);
    }

    if (Number.isInteger(val)) return val.toString();
    return parseFloat(val.toFixed(4)).toString();
}

function formatSubscript(text) {
    if (text === 'RHS' || text === 'Basic' || text === 'Z') {
        return text;
    }
    return text.replace(/([xsa])(\d+)/i, '$1<sub>$2</sub>');
}

function toggleFormat() {
    showFractions = !showFractions;
    toggleFormatBtn.textContent = showFractions ? 'Show as Decimals' : 'Show as Fractions';

    // Re-render all displays
    if (currentSolver) {
        const analyzer = new SensitivityAnalysis(currentSolver);
        displaySolution(currentSolver);
        displayFinalTableau(currentSolver);
        displayShadowPrices(analyzer.getShadowPrices());
        displayRangeOfOptimality(analyzer.getRangeOfOptimality());
        displayRangeOfFeasibility(analyzer.getRangeOfFeasibility());
        displayMatrixComponents(analyzer.getMatrixComponents());
    }
}
