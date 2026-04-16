/**
 * Simplex Algorithm Implementation
 * Handles the core logic of the Simplex method (Tableau approach).
 * Supports Big M method with Symbolic M.
 */

class SimplexSolver {
    constructor(objectiveCoeffs, constraints) {
        this.numVars = objectiveCoeffs.length;
        this.originalConstraints = constraints;
        this.numConstraints = constraints.length;
        
        // Tableau elements will be objects: { v: number, m: number } representing v + mM
        this.tableau = [];
        this.basicVars = []; 
        this.colHeaders = [];
        this.rowHeaders = [];
        this.steps = []; 
        this.currentStep = 0;
        this.isOptimal = false;
        this.status = "Initialized";

        this.initTableau(objectiveCoeffs, constraints);
    }

    // --- Big M Arithmetic Helpers ---
    
    createVal(v, m = 0) {
        return { v, m };
    }

    add(a, b) {
        return { v: a.v + b.v, m: a.m + b.m };
    }

    sub(a, b) {
        return { v: a.v - b.v, m: a.m - b.m };
    }

    mul(a, scalar) {
        // scalar is a number (pivot element is always real in standard simplex)
        return { v: a.v * scalar, m: a.m * scalar };
    }

    div(a, scalar) {
        return { v: a.v / scalar, m: a.m / scalar };
    }

    // Returns true if a < b
    isLess(a, b) {
        if (Math.abs(a.m - b.m) > 1e-9) {
            return a.m < b.m;
        }
        return a.v < b.v - 1e-9;
    }

    // Returns true if a < 0
    isNeg(a) {
        if (Math.abs(a.m) > 1e-9) {
            return a.m < -1e-9;
        }
        return a.v < -1e-9;
    }

    initTableau(objective, constraints) {
        let slacks = []; 
        let artificials = []; 

        constraints.forEach((c, i) => {
            if (c.type === '<=' || !c.type) {
                slacks.push({ row: i, sign: 1, name: `s${i+1}` });
            } else if (c.type === '>=') {
                slacks.push({ row: i, sign: -1, name: `s${i+1}` });
                artificials.push({ row: i, name: `a${i+1}` });
            } else if (c.type === '=') {
                artificials.push({ row: i, name: `a${i+1}` });
            }
        });

        // Headers
        for (let i = 0; i < this.numVars; i++) this.colHeaders.push(`x${i + 1}`);
        slacks.forEach(s => this.colHeaders.push(s.name));
        artificials.forEach(a => this.colHeaders.push(a.name));
        this.colHeaders.push("RHS");

        // Build Constraint Rows
        for (let i = 0; i < this.numConstraints; i++) {
            let row = [];
            // Decision vars
            constraints[i].coeffs.forEach(c => row.push(this.createVal(c)));
            
            // Slacks/Surplus
            slacks.forEach(s => {
                row.push(this.createVal(s.row === i ? s.sign : 0));
            });

            // Artificials
            artificials.forEach(a => {
                row.push(this.createVal(a.row === i ? 1 : 0));
            });

            // RHS
            row.push(this.createVal(constraints[i].rhs));

            this.tableau.push(row);
            
            // Determine initial basic variable
            const art = artificials.find(a => a.row === i);
            if (art) {
                this.rowHeaders.push(art.name);
                this.basicVars.push(this.colHeaders.indexOf(art.name));
            } else {
                const slk = slacks.find(s => s.row === i);
                this.rowHeaders.push(slk.name);
                this.basicVars.push(this.colHeaders.indexOf(slk.name));
            }
        }

        // Build Objective Row (Z)
        // Max Z = cx - M(sum a_i)
        // Z - cx + M(sum a_i) = 0
        
        let zRow = [];
        // Decision vars: -c
        objective.forEach(c => zRow.push(this.createVal(-c)));
        // Slacks: 0
        slacks.forEach(() => zRow.push(this.createVal(0)));
        // Artificials: +M
        artificials.forEach(() => zRow.push(this.createVal(0, 1)));
        // RHS: 0
        zRow.push(this.createVal(0));

        this.tableau.unshift(zRow);
        this.rowHeaders.unshift("Z");

        // Eliminate Artificials from Z row
        artificials.forEach(art => {
            const artColIdx = this.colHeaders.indexOf(art.name);
            const artRowIdx = art.row + 1; 
            
            const factor = { v: 0, m: 1 }; 
            
            for(let j=0; j<this.tableau[0].length; j++) {
                const val = this.tableau[artRowIdx][j].v;
                const subtrahend = { v: 0, m: val };
                
                this.tableau[0][j] = this.sub(this.tableau[0][j], subtrahend);
            }
        });

        const title = artificials.length > 0 ? "Initial Tableau (Big M)" : "Initial Tableau";
        this.saveStep(title, null, null, []);
    }

    saveStep(description, pivot = null, ratios = null, rowOps = []) {
        this.steps.push({
            tableau: JSON.parse(JSON.stringify(this.tableau)),
            rowHeaders: [...this.rowHeaders],
            basicVars: [...this.basicVars],
            description: description,
            pivot: pivot,
            ratios: ratios, 
            rowOps: rowOps
        });
    }

    findPivot() {
        const zRow = this.tableau[0];
        const numCols = zRow.length - 1; 

        // 1. Find entering variable (most negative in Z row)
        let minVal = { v: 0, m: 0 }; // Threshold 0
        let pivotCol = -1;

        for (let j = 0; j < numCols; j++) {
            if (this.isLess(zRow[j], minVal)) {
                minVal = zRow[j];
                pivotCol = j;
            }
        }

        if (pivotCol === -1) {
            this.isOptimal = true;
            this.status = "Optimal Solution Found";
            return null;
        }

        // 2. Find leaving variable (Minimum Ratio Test)
        let minRatio = Infinity;
        let pivotRow = -1;
        let ratios = []; 

        for (let i = 1; i < this.tableau.length; i++) {
            const rhs = this.tableau[i][this.tableau[i].length - 1];
            const coeff = this.tableau[i][pivotCol];
            let ratioVal = null;

            // Coeff must be positive (real number > 0)
            // Constraint rows are real, so check coeff.v
            if (coeff.v > 1e-9) { 
                const ratio = rhs.v / coeff.v;
                ratioVal = ratio;
                if (ratio < minRatio) {
                    minRatio = ratio;
                    pivotRow = i;
                }
            }
            ratios.push(ratioVal);
        }

        if (pivotRow === -1) {
            this.status = "Unbounded Solution";
            this.saveStep("Unbounded Solution Detected", null, ratios);
            return null;
        }

        const lastStep = this.steps[this.steps.length - 1];
        lastStep.pivot = { row: pivotRow, col: pivotCol };
        lastStep.ratios = ratios;

        return { row: pivotRow, col: pivotCol };
    }

    performPivot(pivot) {
        const { row: pivotRowIdx, col: pivotColIdx } = pivot;
        const pivotElement = this.tableau[pivotRowIdx][pivotColIdx].v; // Real number
        const numRows = this.tableau.length;
        const numCols = this.tableau[0].length;
        const rowOps = new Array(numRows).fill(null);

        // 1. Normalize pivot row
        for (let j = 0; j < numCols; j++) {
            this.tableau[pivotRowIdx][j] = this.div(this.tableau[pivotRowIdx][j], pivotElement);
        }
        
        if (Math.abs(pivotElement - 1) > 1e-9) {
             rowOps[pivotRowIdx] = { type: 'normalize', row: pivotRowIdx + 1, val: pivotElement };
        } else {
             rowOps[pivotRowIdx] = { type: 'normalize', row: pivotRowIdx + 1, val: 1 };
        }

        // 2. Update other rows
        for (let i = 0; i < numRows; i++) {
            if (i !== pivotRowIdx) {
                const factor = this.tableau[i][pivotColIdx]; // This can be BigM for Z row
                
                // If factor is 0, skip
                if (Math.abs(factor.v) > 1e-9 || Math.abs(factor.m) > 1e-9) {
                    for (let j = 0; j < numCols; j++) {
                        // R_i = R_i - factor * R_pivot
                        // R_pivot[j] is real (m=0) because we normalized a constraint row.
                        // So we are calculating: BigM - BigM * Real
                        // Wait. R_pivot[j] is {v, 0}.
                        // factor is {fv, fm}.
                        // factor * R_pivot[j] = {fv*v, fm*v}.
                        
                        const pivotRowVal = this.tableau[pivotRowIdx][j].v;
                        const subtrahend = { 
                            v: factor.v * pivotRowVal, 
                            m: factor.m * pivotRowVal 
                        };
                        
                        this.tableau[i][j] = this.sub(this.tableau[i][j], subtrahend);
                    }
                    
                    // Record row op
                    // We need to store factor properly for display
                    rowOps[i] = { type: 'eliminate', row: i + 1, val: factor, sourceRow: pivotRowIdx + 1 };
                } else {
                    rowOps[i] = null;
                }
            }
        }

        // 3. Update Basic Variables
        this.basicVars[pivotRowIdx - 1] = pivotColIdx;
        this.rowHeaders[pivotRowIdx] = this.colHeaders[pivotColIdx];

        const entering = this.colHeaders[pivotColIdx];
        const leaving = this.steps[this.steps.length - 1].rowHeaders[pivotRowIdx];

        this.saveStep(`Pivot: Leaving ${leaving}, Entering ${entering}`, null, null, rowOps);
    }

    solve() {
        // Create a copy of initial tableau with pivot selection info
        if (this.steps.length === 1) {
            this.saveStep("Initial Tableau (Pivot Selection)");
        }

        let maxSteps = 100;
        while (!this.isOptimal && maxSteps > 0) {
            const pivot = this.findPivot();
            if (!pivot) break;
            
            if (this.steps.length === 2) {
                const entering = this.colHeaders[pivot.col];
                const leaving = this.rowHeaders[pivot.row];
                this.steps[1].description = `Leaving ${leaving}, Entering ${entering}`;
            }
            
            this.performPivot(pivot);
            maxSteps--;
        }
        if (!this.isOptimal && maxSteps === 0) {
            this.status = "Max iterations reached";
        }
        
        if (this.isOptimal) {
            const finalTableau = this.tableau;
            const rhsCol = finalTableau[0].length - 1;
            
            // Check if any artificial variable is in the basis with a positive value
            let isInfeasible = false;
            for (let i = 0; i < this.numConstraints; i++) {
                const basicVarIdx = this.basicVars[i];
                const varName = this.colHeaders[basicVarIdx];
                if (varName.startsWith('a')) {
                    const rhsVal = finalTableau[i+1][rhsCol];
                    // Check both the real component and M component
                    // If M component exists (non-zero), it's definitely infeasible
                    // If M component is zero, check if real component is positive
                    if (Math.abs(rhsVal.m) > 1e-9 || rhsVal.v > 1e-9) {
                        isInfeasible = true;
                        break;
                    }
                }
            }
            
            if (isInfeasible) {
                this.status = "Infeasible Solution";
                this.isOptimal = false;
            }
        }
    }

    nextStep() {
        if (this.isOptimal) return false;

        const pivot = this.findPivot();
        if (pivot) {
            this.performPivot(pivot);
            return true;
        }
        return false;
    }

    static generateRandomProblem(numVars = 2) {
        const objective = [];
        for(let i=0; i<numVars; i++) {
            objective.push(Math.floor(Math.random() * 6) + 1);
        }

        const constraints = [];
        const numConstraints = 3;
        
        for(let i=0; i<numConstraints; i++) {
            const coeffs = [];
            for(let j=0; j<numVars; j++) {
                coeffs.push(Math.floor(Math.random() * 4) + 1);
            }
            const rhs = Math.floor(Math.random() * 16) + 5;
            constraints.push({ coeffs, rhs, type: '<=' });
        }

        return {
            objective,
            constraints
        };
    }
}
