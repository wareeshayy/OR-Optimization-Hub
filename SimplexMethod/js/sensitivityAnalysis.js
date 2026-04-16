/**
 * Sensitivity Analysis Module
 * Calculates Shadow Prices, Range of Optimality, and Range of Feasibility.
 */

class SensitivityAnalysis {
    constructor(solver) {
        this.solver = solver;
        this.tableau = solver.tableau;
        this.colHeaders = solver.colHeaders;
        this.rowHeaders = solver.rowHeaders;
        this.basicVars = solver.basicVars; // Indices of basic vars in order of rows
        this.numVars = solver.numVars;
        this.numConstraints = solver.numConstraints;
    }

    /**
     * Helper to get real value from {v, m} object or number
     */
    getVal(val) {
        if (typeof val === 'object' && val !== null && 'v' in val) {
            return val.v;
        }
        return val;
    }

    /**
     * Calculates Shadow Prices (Dual Prices)
     * The shadow price of a constraint is the value of the slack variable in the Z-row of the optimal tableau.
     */
    getShadowPrices() {
        const shadowPrices = [];
        const zRow = this.tableau[0];

        // Iterate over slack variables to find shadow prices
        // Slacks are named s1, s2, ...
        for (let i = 0; i < this.numConstraints; i++) {
            const slackName = `s${i + 1}`;
            const colIdx = this.colHeaders.indexOf(slackName);

            if (colIdx !== -1) {
                const price = this.getVal(zRow[colIdx]);
                shadowPrices.push({
                    constraint: `Constraint ${i + 1}`,
                    shadowPrice: price
                });
            } else {
                // If slack not found (e.g. equality constraint might not have slack in final basis in same way, 
                // but usually we look at the variable associated with the constraint)
                // For Big M, artificial variables might be relevant but for standard sensitivity we look at slacks.
                shadowPrices.push({
                    constraint: `Constraint ${i + 1}`,
                    shadowPrice: 0 // Default or handle complex cases
                });
            }
        }
        return shadowPrices;
    }

    /**
     * Calculates Range of Optimality for Objective Function Coefficients (Cj)
     */
    getRangeOfOptimality() {
        const ranges = [];
        const zRow = this.tableau[0];

        for (let j = 0; j < this.numVars; j++) {
            const varName = `x${j + 1}`;
            const currentCj = this.solver.objective[j];
            const colIdx = j; // Decision variables are first

            // Check if basic or non-basic
            const basicRowIdx = this.basicVars.indexOf(colIdx); // Returns -1 if non-basic, else 0 to numRows-1 (mapped to constraint rows)

            if (basicRowIdx === -1) {
                // Non-Basic Variable
                // Range: -Infinity <= c_j <= c_j + (z_j - c_j)
                // The value in Z-row is (z_j - c_j)
                const reducedCost = this.getVal(zRow[colIdx]);
                ranges.push({
                    variable: varName,
                    current: currentCj,
                    lower: -Infinity,
                    upper: currentCj + reducedCost
                });
            } else {
                // Basic Variable
                // We need to check ratios for all non-basic variables
                // Delta C_basic must satisfy: (z_j - c_j) + Delta * y_kj >= 0 for all non-basic j
                // where y_kj is the element in the row of this basic variable and column j

                // Note: The basic variable is at row `basicRowIdx + 1` in the tableau (row 0 is Z)
                const rowIdx = basicRowIdx + 1;

                let maxNegDelta = -Infinity; // Lower bound for Delta
                let minPosDelta = Infinity;  // Upper bound for Delta

                for (let k = 0; k < this.colHeaders.length - 1; k++) { // Exclude RHS
                    if (!this.basicVars.includes(k)) { // For all non-basic variables
                        const reducedCost = this.getVal(zRow[k]); // (z_k - c_k)
                        const y_ik = this.getVal(this.tableau[rowIdx][k]);

                        if (Math.abs(y_ik) > 1e-9) {
                            const val = -reducedCost / y_ik;
                            if (y_ik > 0) {
                                // Delta >= -reducedCost / y_ik
                                // This gives a lower bound on Delta
                                if (val > maxNegDelta) maxNegDelta = val;
                            } else {
                                // Delta <= -reducedCost / y_ik
                                // This gives an upper bound on Delta
                                if (val < minPosDelta) minPosDelta = val;
                            }
                        }
                    }
                }

                ranges.push({
                    variable: varName,
                    current: currentCj,
                    lower: maxNegDelta === -Infinity ? -Infinity : currentCj + maxNegDelta,
                    upper: minPosDelta === Infinity ? Infinity : currentCj + minPosDelta
                });
            }
        }
        return ranges;
    }

    /**
     * Calculates Range of Feasibility for RHS values (bi)
     */
    getRangeOfFeasibility() {
        const ranges = [];
        const rhsColIdx = this.colHeaders.length - 1;

        for (let i = 0; i < this.numConstraints; i++) {
            const constraintName = `Constraint ${i + 1}`;
            const currentRhs = this.solver.originalConstraints[i].rhs;

            // Find the column index of the slack variable for this constraint
            // Assuming slack variables are s1, s2... corresponding to constraints 1, 2...
            const slackName = `s${i + 1}`;
            const slackColIdx = this.colHeaders.indexOf(slackName);

            if (slackColIdx === -1) {
                ranges.push({
                    constraint: constraintName,
                    current: currentRhs,
                    lower: currentRhs, // Fallback
                    upper: currentRhs
                });
                continue;
            }

            let maxNegDelta = -Infinity;
            let minPosDelta = Infinity;

            // Iterate through all constraint rows (1 to numConstraints)
            for (let k = 1; k <= this.numConstraints; k++) {
                const b_k = this.getVal(this.tableau[k][rhsColIdx]); // Current RHS in tableau
                const s_ki = this.getVal(this.tableau[k][slackColIdx]); // Coeff of slack i in row k

                if (Math.abs(s_ki) > 1e-9) {
                    const val = -b_k / s_ki;
                    if (s_ki > 0) {
                        // Delta >= -b_k / s_ki
                        if (val > maxNegDelta) maxNegDelta = val;
                    } else {
                        // Delta <= -b_k / s_ki
                        if (val < minPosDelta) minPosDelta = val;
                    }
                }
            }

            ranges.push({
                constraint: constraintName,
                current: currentRhs,
                lower: maxNegDelta === -Infinity ? -Infinity : currentRhs + maxNegDelta,
                upper: minPosDelta === Infinity ? Infinity : currentRhs + minPosDelta
            });
        }

        return ranges;
    }

    /**
     * Extracts Matrix Components from the Final Tableau
     * Returns data structure suitable for rendering the Matrix Interpretation table.
     */
    getMatrixComponents() {
        const zRow = this.tableau[0];
        const rhsColIdx = this.colHeaders.length - 1;

        // Identify indices
        const decisionIndices = [];
        const slackIndices = [];

        for (let j = 0; j < this.numVars; j++) {
            decisionIndices.push(j);
        }

        for (let i = 0; i < this.numConstraints; i++) {
            const slackName = `s${i + 1}`;
            const idx = this.colHeaders.indexOf(slackName);
            if (idx !== -1) slackIndices.push(idx);
        }

        // 1. C_B * B^-1 * A - C (Reduced Costs for Decision Vars)
        // This is simply the Z-row values for decision variables
        const reducedCosts = decisionIndices.map(j => this.getVal(zRow[j]));

        // 2. C_B * B^-1 (Shadow Prices / Dual Values)
        // This is the Z-row values for slack variables
        const shadowPrices = slackIndices.map(j => this.getVal(zRow[j]));

        // 3. C_B * B^-1 * b (Optimal Z) - Calculate from basic variable values
        // Use C_B × X_B formula for accuracy instead of Z row RHS which may have errors
        const B_inv_b = [];
        for (let i = 1; i <= this.numConstraints; i++) {
            B_inv_b.push(this.getVal(this.tableau[i][rhsColIdx]));
        }

        // Get C_B (objective coefficients of basic variables)
        const C_B = [];
        for (let i = 0; i < this.numConstraints; i++) {
            const basicVarIdx = this.basicVars[i];
            const varName = this.colHeaders[basicVarIdx];
            if (varName && varName.startsWith('x')) {
                const varNum = parseInt(varName.substring(1)) - 1;
                C_B.push(this.solver.objective[varNum]);
            } else {
                C_B.push(0); // Slack/artificial variables have 0 objective coefficient
            }
        }

        // Calculate Z = C_B × X_B
        let optimalZ = 0;
        for (let i = 0; i < this.numConstraints; i++) {
            optimalZ += C_B[i] * B_inv_b[i];
        }

        // 4. B^-1 * A (Constraint coefficients for Decision Vars in final tableau)
        const B_inv_A = [];
        for (let i = 1; i <= this.numConstraints; i++) {
            const row = [];
            decisionIndices.forEach(j => row.push(this.getVal(this.tableau[i][j])));
            B_inv_A.push(row);
        }

        // 5. B^-1 (Constraint coefficients for Slack Vars in final tableau)
        const B_inv = [];
        for (let i = 1; i <= this.numConstraints; i++) {
            const row = [];
            slackIndices.forEach(j => row.push(this.getVal(this.tableau[i][j])));
            B_inv.push(row);
        }

        // 6. B^-1 * b (Final RHS values) - already calculated above as B_inv_b

        return {
            reducedCosts,
            shadowPrices,
            optimalZ,
            B_inv_A,
            B_inv,
            B_inv_b,
            decisionIndices,
            slackIndices
        };
    }
}

// Export for usage
if (typeof window !== 'undefined') {
    window.SensitivityAnalysis = SensitivityAnalysis;
}
