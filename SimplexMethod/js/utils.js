// Utility functions

/**
 * Converts a decimal number to a fraction string (e.g., "1/2").
 * @param {number} decimal The number to convert.
 * @returns {string} The fraction representation or the original number if it's an integer.
 */
function toFraction(decimal) {
    if (Number.isInteger(decimal)) return decimal.toString();

    const sign = decimal < 0 ? "-" : "";
    decimal = Math.abs(decimal);

    const tolerance = 1.0E-6;
    let h1 = 1;
    let h2 = 0;
    let k1 = 0;
    let k2 = 1;
    let b = decimal;
    
    do {
        let a = Math.floor(b);
        let aux = h1;
        h1 = a * h1 + h2;
        h2 = aux;
        aux = k1;
        k1 = a * k1 + k2;
        k2 = aux;
        b = 1 / (b - a);
    } while (Math.abs(decimal - h1 / k1) > decimal * tolerance);

    return `${sign}${h1}/${k1}`;
}

/**
 * Formats variable names with HTML subscripts (e.g., "x1" → "x<sub>1</sub>").
 * @param {string} text The text to format (e.g., "x1", "s2", "a3").
 * @returns {string} The formatted HTML string.
 */
function formatSubscript(text) {
    if (text === 'RHS' || text === 'Basic' || text === 'Z') {
        return text;
    }
    return text.replace(/([xsa])(\d+)/i, '$1<sub>$2</sub>');
}

/**
 * Builds HTML for a constraint row with variable inputs.
 * @param {number} varCount Number of variables.
 * @param {Array<number>} coeffs Coefficient values (optional).
 * @param {number} rhs Right-hand side value (optional).
 * @param {string} constraintType Constraint type: '<=', '>=', or '=' (optional).
 * @returns {string} HTML string for the constraint row.
 */
function buildConstraintRowHTML(varCount, coeffs = null, rhs = null, constraintType = '<=') {
    let html = '';
    
    for (let i = 1; i <= varCount; i++) {
        const coeff = coeffs ? coeffs[i-1] : Math.floor(Math.random() * 10) + 1;
        html += `
            <div class="term">
                <input type="number" value="${coeff}" class="coeff-input">
                <span>x<sub>${i}</sub></span>
            </div>
        `;
        if (i < varCount) {
            html += '<span class="operator">+</span>';
        }
    }
    
    const rhsValue = rhs !== null ? rhs : Math.floor(Math.random() * 21) + 5;
    html += `
        <select class="inequality-select">
            <option value="<=" ${constraintType === '<=' ? 'selected' : ''}>≤</option>
            <option value=">=" ${constraintType === '>=' ? 'selected' : ''}>≥</option>
            <option value="=" ${constraintType === '=' ? 'selected' : ''}>=</option>
        </select>
        <input type="number" value="${rhsValue}" class="rhs-input">
    `;
    
    return html;
}

/**
 * Builds formatted string of objective function terms.
 * @param {Array<number>} objective Array of objective coefficients.
 * @param {boolean} negate Whether to negate the coefficients (for Z equation).
 * @returns {string} Formatted objective terms like "3x<sub>1</sub> + 5x<sub>2</sub>".
 */
function buildObjectiveTerms(objective, negate = false) {
    let result = '';
    objective.forEach((c, i) => {
        const coeff = negate ? -c : c;
        if (negate) {
            // For negated (Z equation format): " - 3x₁ - 5x₂"
            const sign = coeff >= 0 ? '+' : '-';
            result += ` ${sign} ${Math.abs(coeff)}x<sub>${i+1}</sub>`;
        } else {
            // For normal objective: "3x₁ + 5x₂"
            if (i > 0 && c >= 0) result += ' + ';
            result += `${c}x<sub>${i+1}</sub>`;
        }
    });
    return result;
}
