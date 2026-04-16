/**
 * Branch and Bound Algorithm Implementation
 * For Integer Linear Programming (ILP) problems
 * Uses Simplex method as subroutine for LP relaxation
 */

class BranchAndBoundSolver {
  constructor(objectiveCoeffs, constraints, integerVars = null) {
    this.objective = objectiveCoeffs;
    this.constraints = constraints;
    this.numVars = objectiveCoeffs.length;
    this.originalConstraintCount = constraints.length; // Store original count for visualization

    // By default, all variables are integers
    this.integerVars =
      integerVars || Array.from({ length: this.numVars }, (_, i) => i);

    this.nodes = [];
    this.bestSolution = null;
    this.bestBound = -Infinity;
    this.steps = [];
    this.nodeCounter = 0;
    this.status = "Initialized";
    this.isComplete = false;

    // For visualization
    this.treeStructure = {
      root: null,
      levels: [],
    };
  }

  /**
   * Create a new node in the B&B tree
   */
  createNode(
    constraints,
    parentId = null,
    branchVar = null,
    branchType = null,
    branchValue = null
  ) {
    const nodeId = this.nodeCounter++;
    const node = {
      id: nodeId,
      parentId: parentId,
      constraints: JSON.parse(JSON.stringify(constraints)),
      branchVar: branchVar,
      branchType: branchType, // 'upper' or 'lower'
      branchValue: branchValue,
      solution: null,
      objectiveValue: null,
      status: "pending", // 'pending', 'solved', 'pruned', 'integer', 'infeasible'
      prunedReason: null,
      children: [],
      depth: 0,
      lpSolver: null,
      lpSteps: [], // Store simplex steps for this node
    };

    // Calculate depth
    if (parentId !== null) {
      const parent = this.nodes.find((n) => n.id === parentId);
      if (parent) {
        node.depth = parent.depth + 1;
        parent.children.push(nodeId);
      }
    }

    this.nodes.push(node);
    return node;
  }

  /**
   * Solve LP relaxation at a node using Simplex
   */
  solveLPRelaxation(node) {
    try {
      const solver = new SimplexSolver(this.objective, node.constraints);
      solver.objective = this.objective;
      solver.solve();

      node.lpSolver = solver;
      node.lpSteps = solver.steps;
      node.lpColHeaders = solver.colHeaders; // Store column headers for visualization

      if (solver.isOptimal) {
        // Extract solution
        const solution = this.extractSolution(solver);
        node.solution = solution;
        node.objectiveValue = this.getObjectiveValue(solver);
        node.status = "solved";
        return true;
      } else {
        node.status = "infeasible";
        node.prunedReason = solver.status;
        return false;
      }
    } catch (e) {
      node.status = "infeasible";
      node.prunedReason = "Solver error: " + e.message;
      return false;
    }
  }

  /**
   * Extract solution values from Simplex solver
   */
  extractSolution(solver) {
    const solution = new Array(this.numVars).fill(0);

    // Check if solver has steps
    if (!solver.steps || solver.steps.length === 0) {
      return solution;
    }

    const finalStep = solver.steps[solver.steps.length - 1];

    // Check if finalStep has valid data
    if (!finalStep || !finalStep.tableau || !finalStep.rowHeaders) {
      return solution;
    }

    const finalTableau = finalStep.tableau;
    const rowHeaders = finalStep.rowHeaders;

    for (let i = 0; i < this.numVars; i++) {
      const varName = `x${i + 1}`;
      const rowIndex = rowHeaders.indexOf(varName);
      if (rowIndex !== -1 && finalTableau[rowIndex]) {
        const cell = finalTableau[rowIndex][finalTableau[rowIndex].length - 1];
        if (cell !== undefined && cell !== null) {
          solution[i] = typeof cell === "object" && cell.v !== undefined ? cell.v : (typeof cell === "number" ? cell : 0);
        }
      }
    }

    return solution;
  }

  /**
   * Get objective value from Simplex solver - Calculate as C_B × X_B for accuracy
   */
  getObjectiveValue(solver) {
    // Check if solver has steps
    if (!solver.steps || solver.steps.length === 0) {
      return 0;
    }

    const finalStep = solver.steps[solver.steps.length - 1];

    // Check if finalStep has valid data
    if (!finalStep || !finalStep.tableau || !finalStep.rowHeaders) {
      return 0;
    }

    const finalTableau = finalStep.tableau;
    const rowHeaders = finalStep.rowHeaders;
    const objective = solver.objective || this.objective;

    // Calculate Z = C_B × X_B (sum of objective coefficients times basic variable values)
    let zVal = 0;
    const numVars = objective.length;
    for (let i = 0; i < numVars; i++) {
      const varName = `x${i + 1}`;
      const rowIndex = rowHeaders.indexOf(varName);
      if (rowIndex !== -1 && finalTableau[rowIndex]) {
        const cell = finalTableau[rowIndex][finalTableau[rowIndex].length - 1];
        if (cell !== undefined && cell !== null) {
          const varValue = typeof cell === "object" && cell.v !== undefined ? cell.v : (typeof cell === "number" ? cell : 0);
          zVal += objective[i] * varValue;
        }
      }
    }

    return zVal;
  }

  /**
   * Check if solution is integer for all integer variables
   */
  isIntegerSolution(solution) {
    for (const varIdx of this.integerVars) {
      const val = solution[varIdx];
      if (Math.abs(val - Math.round(val)) > 1e-6) {
        return false;
      }
    }
    return true;
  }

  /**
   * Find the most fractional variable for branching
   */
  findBranchingVariable(solution) {
    let maxFractional = 0;
    let branchVar = -1;

    for (const varIdx of this.integerVars) {
      const val = solution[varIdx];
      const fractional = Math.abs(val - Math.round(val));

      // Find the variable closest to 0.5 (most fractional)
      const distFromHalf = Math.abs(fractional - 0.5);
      const fractionality = 0.5 - distFromHalf;

      if (fractional > 1e-6 && fractionality > maxFractional) {
        maxFractional = fractionality;
        branchVar = varIdx;
      }
    }

    return branchVar;
  }

  /**
   * Create branching constraints
   */
  createBranchConstraints(node, branchVar) {
    const val = node.solution[branchVar];
    const floorVal = Math.floor(val);
    const ceilVal = Math.ceil(val);

    // Lower branch: x_j <= floor(val)
    const lowerConstraints = JSON.parse(JSON.stringify(node.constraints));
    const lowerCoeffs = new Array(this.numVars).fill(0);
    lowerCoeffs[branchVar] = 1;
    lowerConstraints.push({
      coeffs: lowerCoeffs,
      rhs: floorVal,
      type: "<=",
    });

    // Upper branch: x_j >= ceil(val)
    const upperConstraints = JSON.parse(JSON.stringify(node.constraints));
    const upperCoeffs = new Array(this.numVars).fill(0);
    upperCoeffs[branchVar] = 1;
    upperConstraints.push({
      coeffs: upperCoeffs,
      rhs: ceilVal,
      type: ">=",
    });

    return {
      lower: { constraints: lowerConstraints, value: floorVal },
      upper: { constraints: upperConstraints, value: ceilVal },
    };
  }

  /**
   * Process a single node
   */
  processNode(node) {
    const step = {
      type: "process_node",
      nodeId: node.id,
      description: "",
      details: {},
      lpSteps: [],
      lpColHeaders: [], // Store column headers for tableau rendering
      constraints: JSON.parse(JSON.stringify(node.constraints)), // Store constraints for display
      objective: this.objective, // Store objective for display
      originalConstraintCount: this.originalConstraintCount, // Store for highlighting branch constraints
    };

    // Solve LP relaxation
    const isFeasible = this.solveLPRelaxation(node);
    step.lpSteps = node.lpSteps;
    step.lpColHeaders = node.lpColHeaders || []; // Copy column headers

    if (!isFeasible) {
      step.description = `Node ${node.id}: Infeasible (${node.prunedReason})`;
      step.details = {
        action: "pruned",
        reason: "infeasible",
      };
      this.steps.push(step);
      return null;
    }

    const objValue = node.objectiveValue;
    step.details.objectiveValue = objValue;
    step.details.solution = [...node.solution];

    // Pruning check: bound
    if (objValue <= this.bestBound) {
      node.status = "pruned";
      node.prunedReason = `Bound ${objValue.toFixed(
        4
      )} ≤ Best ${this.bestBound.toFixed(4)}`;
      step.description = `Node ${node.id}: Pruned by bound (${objValue.toFixed(
        2
      )} ≤ ${this.bestBound.toFixed(2)})`;
      step.details = {
        action: "pruned",
        reason: "bound",
        nodeObjective: objValue,
        bestBound: this.bestBound,
      };
      this.steps.push(step);
      return null;
    }

    // Check if solution is integer
    if (this.isIntegerSolution(node.solution)) {
      node.status = "integer";

      // Update best solution
      if (objValue > this.bestBound) {
        this.bestBound = objValue;
        this.bestSolution = {
          values: [...node.solution],
          objective: objValue,
          nodeId: node.id,
        };

        step.description = `Node ${node.id
          }: Integer solution found! Z = ${objValue.toFixed(2)} (NEW BEST)`;
        step.details = {
          action: "integer_found",
          isNewBest: true,
          solution: node.solution,
          objective: objValue,
        };
      } else {
        step.description = `Node ${node.id
          }: Integer solution Z = ${objValue.toFixed(
            2
          )} (not better than ${this.bestBound.toFixed(2)})`;
        step.details = {
          action: "integer_found",
          isNewBest: false,
        };
      }

      this.steps.push(step);
      return null;
    }

    // Need to branch
    const branchVar = this.findBranchingVariable(node.solution);
    const branchValue = node.solution[branchVar];

    step.description = `Node ${node.id}: LP optimal Z = ${objValue.toFixed(
      2
    )}, x${branchVar + 1} = ${branchValue.toFixed(4)} (fractional) → Branch`;
    step.details = {
      action: "branch",
      branchVar: branchVar,
      branchValue: branchValue,
      floorValue: Math.floor(branchValue),
      ceilValue: Math.ceil(branchValue),
    };

    this.steps.push(step);

    return {
      branchVar: branchVar,
      branchValue: branchValue,
    };
  }

  /**
   * Main solve method - Best-First Search
   */
  solve() {
    // Create root node
    const rootNode = this.createNode(this.constraints);
    this.treeStructure.root = rootNode.id;

    // Initialize priority queue (best-first by upper bound)
    let activeNodes = [rootNode];

    // Initial step
    this.steps.push({
      type: "initialize",
      description: "Starting Branch and Bound",
      details: {
        numVars: this.numVars,
        integerVars: this.integerVars.map((i) => `x${i + 1}`),
        numConstraints: this.constraints.length,
      },
    });

    let maxIterations = 100;

    while (activeNodes.length > 0 && maxIterations > 0) {
      maxIterations--;

      // Select node with best (highest) bound - Best First Search
      activeNodes.sort((a, b) => {
        if (a.objectiveValue === null) return -1;
        if (b.objectiveValue === null) return 1;
        return b.objectiveValue - a.objectiveValue;
      });

      const currentNode = activeNodes.shift();

      // Process node
      const branchResult = this.processNode(currentNode);

      if (branchResult) {
        // Create child nodes
        const branches = this.createBranchConstraints(
          currentNode,
          branchResult.branchVar
        );

        // Lower branch (x_j <= floor)
        const lowerNode = this.createNode(
          branches.lower.constraints,
          currentNode.id,
          branchResult.branchVar,
          "lower",
          branches.lower.value
        );

        // Upper branch (x_j >= ceil)
        const upperNode = this.createNode(
          branches.upper.constraints,
          currentNode.id,
          branchResult.branchVar,
          "upper",
          branches.upper.value
        );

        // Add branch step
        this.steps.push({
          type: "branch",
          nodeId: currentNode.id,
          description: `Branching on x${branchResult.branchVar + 1
            } = ${branchResult.branchValue.toFixed(4)}`,
          details: {
            branchVar: branchResult.branchVar,
            branchValue: branchResult.branchValue,
            lowerNodeId: lowerNode.id,
            upperNodeId: upperNode.id,
            lowerConstraint: `x${branchResult.branchVar + 1} ≤ ${branches.lower.value
              }`,
            upperConstraint: `x${branchResult.branchVar + 1} ≥ ${branches.upper.value
              }`,
          },
        });

        activeNodes.push(lowerNode);
        activeNodes.push(upperNode);
      }
    }

    // Final step
    this.isComplete = true;
    if (this.bestSolution) {
      this.status = "Optimal Integer Solution Found";
      this.steps.push({
        type: "complete",
        description: `Branch and Bound Complete - Optimal Integer Solution Found`,
        details: {
          solution: this.bestSolution.values,
          objective: this.bestSolution.objective,
          totalNodes: this.nodes.length,
          optimalNodeId: this.bestSolution.nodeId,
        },
      });
    } else {
      this.status = "No Feasible Integer Solution";
      this.steps.push({
        type: "complete",
        description: "Branch and Bound Complete - No Feasible Integer Solution",
        details: {
          totalNodes: this.nodes.length,
        },
      });
    }

    return this.bestSolution;
  }

  /**
   * Generate a random ILP problem
   */
  static generateRandomProblem(numVars = 2) {
    const objective = [];
    for (let i = 0; i < numVars; i++) {
      objective.push(Math.floor(Math.random() * 8) + 2);
    }

    const constraints = [];
    const numConstraints = 3;

    for (let i = 0; i < numConstraints; i++) {
      const coeffs = [];
      for (let j = 0; j < numVars; j++) {
        coeffs.push(Math.floor(Math.random() * 5) + 1);
      }
      const rhs = Math.floor(Math.random() * 12) + 8;
      constraints.push({ coeffs, rhs, type: "<=" });
    }

    return {
      objective,
      constraints,
      integerVars: Array.from({ length: numVars }, (_, i) => i),
    };
  }
}

// Export for usage
if (typeof window !== "undefined") {
  window.BranchAndBoundSolver = BranchAndBoundSolver;
}
