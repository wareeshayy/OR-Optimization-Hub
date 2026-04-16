/**
 * Final Table Recovery Module
 * Recovers missing values in a partial final simplex tableau using B^-1 calculations.
 */

class FinalTableRecovery {
    constructor() {
        this.numVars = 0;
        this.numConstraints = 0;
        this.constraintTypes = []; // Store constraint types for slack/surplus logic
    }

    // --- Matrix Utility Functions ---

    /**
     * Multiply matrix by vector: result = M * v
     */
    multiplyMatrixVector(matrix, vector) {
        return matrix.map(row =>
            row.reduce((sum, val, j) => sum + val * vector[j], 0)
        );
    }

    /**
     * Multiply matrix by matrix: result = A * B
     */
    multiplyMatrixMatrix(A, B) {
        const rowsA = A.length;
        const colsA = A[0].length;
        const colsB = B[0].length;
        const result = [];
        for (let i = 0; i < rowsA; i++) {
            result[i] = [];
            for (let j = 0; j < colsB; j++) {
                let sum = 0;
                for (let k = 0; k < colsA; k++) {
                    sum += A[i][k] * B[k][j];
                }
                result[i][j] = sum;
            }
        }
        return result;
    }

    /**
     * Dot product of two vectors
     */
    dotProduct(v1, v2) {
        return v1.reduce((sum, val, i) => sum + val * v2[i], 0);
    }

    /**
     * Row vector times matrix: result = v * M
     */
    vectorTimesMatrix(vector, matrix) {
        const cols = matrix[0].length;
        const result = [];
        for (let j = 0; j < cols; j++) {
            let sum = 0;
            for (let i = 0; i < vector.length; i++) {
                sum += vector[i] * matrix[i][j];
            }
            result.push(sum);
        }
        return result;
    }

    /**
     * Compute inverse of a matrix using Gauss-Jordan elimination
     */
    invertMatrix(matrix) {
        const n = matrix.length;
        // Create augmented matrix [A|I]
        const aug = matrix.map((row, i) => {
            const newRow = [...row];
            for (let j = 0; j < n; j++) {
                newRow.push(i === j ? 1 : 0);
            }
            return newRow;
        });

        // Gauss-Jordan elimination
        for (let col = 0; col < n; col++) {
            // Find pivot
            let maxRow = col;
            for (let row = col + 1; row < n; row++) {
                if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) {
                    maxRow = row;
                }
            }

            // Swap rows
            [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];

            // Check for singular matrix
            if (Math.abs(aug[col][col]) < 1e-10) {
                throw new Error("Matrix is singular and cannot be inverted");
            }

            // Scale pivot row
            const pivot = aug[col][col];
            for (let j = 0; j < 2 * n; j++) {
                aug[col][j] /= pivot;
            }

            // Eliminate column
            for (let row = 0; row < n; row++) {
                if (row !== col) {
                    const factor = aug[row][col];
                    for (let j = 0; j < 2 * n; j++) {
                        aug[row][j] -= factor * aug[col][j];
                    }
                }
            }
        }

        // Extract inverse (right half of augmented matrix)
        return aug.map(row => row.slice(n));
    }

    // --- Core Recovery Functions ---

    /**
     * Extract B^-1 from slack variable columns in the final tableau.
     * In the final tableau, the columns under slack variables form B^-1.
     * 
     * @param {Array<Array<number|null>>} tableau - Partial tableau (null = missing)
     * @param {number[]} slackIndices - Column indices of slack variables in the tableau
     * @returns {Array<Array<number>>|null} - B^-1 matrix or null if incomplete
     */
    extractBInverseFromSlackColumns(tableau, slackIndices) {
        const numConstraints = tableau.length - 1; // Exclude Z row
        const B_inv = [];

        for (let i = 1; i <= numConstraints; i++) {
            const row = [];
            for (const slackIdx of slackIndices) {
                const val = tableau[i][slackIdx];
                if (val === null || val === undefined || val === '?') {
                    return null; // B^-1 is incomplete
                }
                row.push(parseFloat(val));
            }
            B_inv.push(row);
        }

        return B_inv;
    }

    /**
     * Calculate B^-1 from original constraints and basic variable indices.
     * B is formed by selecting columns of [A|I] corresponding to basic variables.
     * 
     * @param {Array} constraints - Original constraints with coeffs, rhs, type
     * @param {number[]} basicVarIndices - Indices of basic variables (0-indexed across all variables)
     * @param {number} numDecisionVars - Number of decision variables
     * @returns {Array<Array<number>>} - B^-1 matrix
     */
    calculateBInverseFromConstraints(constraints, basicVarIndices, numDecisionVars) {
        const m = constraints.length;

        // Build the full augmented matrix [A|I] where I accounts for slack/surplus/artificial
        // For simplicity, we'll build B directly from basicVarIndices
        const B = [];

        for (let i = 0; i < m; i++) {
            const row = [];
            for (const varIdx of basicVarIndices) {
                if (varIdx < numDecisionVars) {
                    // Decision variable column from A
                    row.push(constraints[i].coeffs[varIdx]);
                } else {
                    // Slack/surplus variable - identity matrix column
                    const slackIdx = varIdx - numDecisionVars;
                    row.push(slackIdx === i ? 1 : 0);
                }
            }
            B.push(row);
        }

        return this.invertMatrix(B);
    }

    /**
     * Compute C_B (costs of basic variables) from objective function
     * 
     * @param {number[]} objective - Objective function coefficients for decision vars
     * @param {number[]} basicVarIndices - Indices of basic variables
     * @param {number} numDecisionVars - Number of decision variables
     * @returns {number[]} - C_B vector
     */
    computeCB(objective, basicVarIndices, numDecisionVars) {
        return basicVarIndices.map(idx => {
            if (idx < numDecisionVars) {
                return objective[idx];
            } else {
                return 0; // Slack/surplus/artificial have cost 0
            }
        });
    }

    /**
     * Recover all missing values given B^-1 and original problem data
     * 
     * @param {Array<Array<number>>} B_inv - The basis inverse matrix
     * @param {Array} constraints - Original constraints
     * @param {number[]} objective - Objective function coefficients
     * @param {number[]} basicVarIndices - Indices of basic variables
     * @returns {Object} - All computed tableau components
     */
    recoverAllValues(B_inv, constraints, objective, basicVarIndices) {
        const m = constraints.length;
        const n = objective.length;

        // Original A matrix and b vector
        const A = constraints.map(c => [...c.coeffs]);
        const b = constraints.map(c => c.rhs);

        // Count slack variables
        const numSlacks = m; // One per constraint for <= constraints

        // C_B: costs of basic variables
        const C_B = this.computeCB(objective, basicVarIndices, n);

        // B^-1 * b = X_B (solution values / RHS in final tableau)
        const B_inv_b = this.multiplyMatrixVector(B_inv, b);

        // B^-1 * A (transformed decision variable coefficients)
        const B_inv_A = this.multiplyMatrixMatrix(B_inv, A);

        // C_B * B^-1 (shadow prices / dual values)
        const shadowPrices = this.vectorTimesMatrix(C_B, B_inv);

        // C_B * B^-1 * A - C (reduced costs for decision variables)
        const C_B_B_inv_A = this.vectorTimesMatrix(C_B, B_inv_A);
        const reducedCosts = C_B_B_inv_A.map((val, j) => val - objective[j]);

        // C_B * B^-1 * b (optimal Z value)
        const optimalZ = this.dotProduct(C_B, B_inv_b);

        // Build complete final tableau
        const finalTableau = this.buildCompleteTableau(
            reducedCosts,
            shadowPrices,
            optimalZ,
            B_inv_A,
            B_inv,
            B_inv_b,
            n,
            numSlacks
        );

        return {
            B_inv,
            C_B,
            B_inv_b,
            B_inv_A,
            shadowPrices,
            reducedCosts,
            optimalZ,
            finalTableau,
            basicVarIndices
        };
    }

    /**
     * Build the complete final tableau structure
     */
    buildCompleteTableau(reducedCosts, shadowPrices, optimalZ, B_inv_A, B_inv, B_inv_b, numVars, numSlacks) {
        const tableau = [];

        // Z row: [reducedCosts | shadowPrices | optimalZ]
        const zRow = [...reducedCosts, ...shadowPrices, optimalZ];
        tableau.push(zRow);

        // Constraint rows: [B_inv_A | B_inv | B_inv_b]
        const numConstraints = B_inv.length;
        for (let i = 0; i < numConstraints; i++) {
            const row = [...B_inv_A[i], ...B_inv[i], B_inv_b[i]];
            tableau.push(row);
        }

        return tableau;
    }

    /**
     * Parse a partial tableau input and identify missing values
     * 
     * @param {Array<Array<string|number>>} inputTableau - User input with "?" for missing
     * @returns {Object} - Parsed tableau with known values and missing indices
     */
    parsePartialTableau(inputTableau) {
        const known = [];
        const missing = [];

        for (let i = 0; i < inputTableau.length; i++) {
            known[i] = [];
            for (let j = 0; j < inputTableau[i].length; j++) {
                const val = inputTableau[i][j];
                if (val === '?' || val === '' || val === null || val === undefined) {
                    known[i][j] = null;
                    missing.push({ row: i, col: j });
                } else {
                    known[i][j] = parseFloat(val);
                }
            }
        }

        return { known, missing };
    }

    /**
     * Identify basic variables from the final tableau
     * A variable is basic if its column has exactly one 1 and rest zeros in constraint rows
     * 
     * @param {Array<Array<number|null>>} tableau - The tableau
     * @param {number} numConstraints - Number of constraints
     * @returns {number[]} - Indices of basic variables for each constraint row
     */
    identifyBasicVariables(tableau, numConstraints) {
        const numCols = tableau[0].length - 1; // Exclude RHS
        const basicVars = new Array(numConstraints).fill(-1);

        for (let col = 0; col < numCols; col++) {
            let oneCount = 0;
            let oneRow = -1;
            let isBasic = true;

            for (let row = 1; row <= numConstraints; row++) {
                const val = tableau[row][col];
                if (val === null) {
                    isBasic = false;
                    break;
                }
                if (Math.abs(val - 1) < 1e-9) {
                    oneCount++;
                    oneRow = row - 1; // 0-indexed constraint
                } else if (Math.abs(val) > 1e-9) {
                    isBasic = false;
                    break;
                }
            }

            if (isBasic && oneCount === 1 && basicVars[oneRow] === -1) {
                basicVars[oneRow] = col;
            }
        }

        return basicVars;
    }

    /**
     * Validate recovered values against known values in partial tableau
     * 
     * @param {Array<Array<number>>} recovered - Recovered complete tableau
     * @param {Array<Array<number|null>>} known - Original tableau with nulls for missing
     * @returns {Object} - Validation result with matches and mismatches
     */
    validateRecovery(recovered, known) {
        const mismatches = [];

        for (let i = 0; i < known.length; i++) {
            for (let j = 0; j < known[i].length; j++) {
                if (known[i][j] !== null) {
                    if (Math.abs(recovered[i][j] - known[i][j]) > 1e-6) {
                        mismatches.push({
                            row: i,
                            col: j,
                            expected: known[i][j],
                            got: recovered[i][j]
                        });
                    }
                }
            }
        }

        return {
            isValid: mismatches.length === 0,
            mismatches
        };
    }

    /**
     * Generate step-by-step calculation details for visualization
     */
    generateSteps(B_inv, constraints, objective, basicVarIndices, result) {
        const steps = [];
        const n = objective.length;
        const m = constraints.length;
        const A = constraints.map(c => [...c.coeffs]);
        const b = constraints.map(c => c.rhs);

        // Step 1: Identify B^-1
        steps.push({
            title: "Step 1: Identify B⁻¹ (Basis Inverse)",
            description: "B⁻¹ is found from the slack variable columns in the final tableau, or computed from the basis matrix.",
            formula: "B⁻¹",
            result: B_inv
        });

        // Step 2: C_B
        steps.push({
            title: "Step 2: Determine Cᵦ (Basic Variable Costs)",
            description: "Cᵦ contains the objective function coefficients for the basic variables. Slack variables have cost 0.",
            formula: "Cᵦ = [c values for basic variables]",
            result: result.C_B
        });

        // Step 3: B^-1 * b
        steps.push({
            title: "Step 3: Calculate B⁻¹b (Basic Variable Values)",
            description: "Multiply B⁻¹ by the original RHS vector b to get the solution values.",
            formula: "Xᵦ = B⁻¹b",
            inputs: { "B⁻¹": B_inv, "b": b },
            result: result.B_inv_b
        });

        // Step 4: B^-1 * A
        steps.push({
            title: "Step 4: Calculate B⁻¹A (Transformed Coefficients)",
            description: "Multiply B⁻¹ by the original constraint matrix A.",
            formula: "B⁻¹A",
            inputs: { "B⁻¹": B_inv, "A": A },
            result: result.B_inv_A
        });

        // Step 5: C_B * B^-1
        steps.push({
            title: "Step 5: Calculate CᵦB⁻¹ (Shadow Prices)",
            description: "Multiply Cᵦ (row vector) by B⁻¹ to get shadow prices / dual values.",
            formula: "CᵦB⁻¹",
            inputs: { "Cᵦ": result.C_B, "B⁻¹": B_inv },
            result: result.shadowPrices
        });

        // Step 6: C_B * B^-1 * A - C
        steps.push({
            title: "Step 6: Calculate CᵦB⁻¹A - C (Reduced Costs)",
            description: "The reduced costs (zⱼ - cⱼ) for the Z-row under decision variables.",
            formula: "CᵦB⁻¹A - C",
            inputs: { "CᵦB⁻¹": result.shadowPrices, "A": A, "C": objective },
            result: result.reducedCosts
        });

        // Step 7: C_B * B^-1 * b
        steps.push({
            title: "Step 7: Calculate CᵦB⁻¹b (Optimal Z)",
            description: "The optimal objective function value.",
            formula: "Z* = CᵦB⁻¹b = Cᵦ · Xᵦ",
            inputs: { "Cᵦ": result.C_B, "B⁻¹b": result.B_inv_b },
            result: result.optimalZ
        });

        return steps;
    }
}

// Export for usage
if (typeof window !== 'undefined') {
    window.FinalTableRecovery = FinalTableRecovery;
}
