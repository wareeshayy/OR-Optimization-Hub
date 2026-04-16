/**
 * Shortest Path Problem Solver
 * Using Dynamic Programming with Backward Recursion
 * Stage-by-stage computation similar to the handwritten notes approach
 */

class ShortestPathSolver {
  constructor(stages, edges) {
    this.stages = stages; // Array of stage arrays, each containing node names
    this.edges = edges; // Object: { "A-B": cost, ... }
    this.numStages = stages.length;

    // DP results: f[node] = { cost: min cost to destination, nextNode: optimal next node }
    this.f = {};

    // All nodes set
    this.allNodes = new Set();
    stages.forEach((stage) => stage.forEach((node) => this.allNodes.add(node)));

    // Adjacency list: node -> [{to: node, cost: number}]
    this.adj = {};
    this.allNodes.forEach((node) => (this.adj[node] = []));

    Object.entries(edges).forEach(([edge, cost]) => {
      const [from, to] = edge.split("-");
      if (this.adj[from]) {
        this.adj[from].push({ to, cost });
      }
    });

    // Steps for visualization
    this.steps = [];

    // Solution
    this.shortestPath = [];
    this.shortestCost = Infinity;
  }

  /**
   * Solve the shortest path problem using backward recursion
   */
  solve() {
    const n = this.numStages;

    // Add initialization step
    this.steps.push({
      type: "init",
      title: "Problem Setup",
      description: this.generateProblemDescription(),
      currentStage: null,
      currentNode: null,
      dpState: {},
      highlightEdges: [],
      highlightNodes: [],
    });

    // Add formula explanation step
    this.steps.push({
      type: "formula",
      title: "Dynamic Programming Formula (Backward Recursion)",
      description: `
        <div class="formula-display">
          <div class="formula-title">Recurrence Relation:</div>
          <p><strong>f<sub>k</sub>(x<sub>k</sub>) = min<sub>x<sub>k+1</sub></sub> { d(x<sub>k</sub>, x<sub>k+1</sub>) + f<sub>k+1</sub>(x<sub>k+1</sub>) }</strong></p>
        </div>
        <p style="margin-top: 1rem;"><strong>Where:</strong></p>
        <ul style="margin-left: 1.5rem; margin-top: 0.5rem;">
          <li>f<sub>k</sub>(x<sub>k</sub>) = Minimum cost from node x<sub>k</sub> at stage k to the destination</li>
          <li>d(x<sub>k</sub>, x<sub>k+1</sub>) = Direct edge cost from x<sub>k</sub> to x<sub>k+1</sub></li>
          <li>f<sub>k+1</sub>(x<sub>k+1</sub>) = Already computed minimum cost from x<sub>k+1</sub> to destination</li>
          <li>x<sub>k</sub>* = Optimal decision (next node) at state x<sub>k</sub></li>
        </ul>
        <p style="margin-top: 1rem;"><strong>Solution Strategy:</strong> Start from destination (Stage ${n}) and work backwards to source (Stage 1)</p>
      `,
      currentStage: null,
      currentNode: null,
      dpState: {},
      highlightEdges: [],
      highlightNodes: [],
    });

    // Initialize destination stage (last stage)
    // f(destination) = 0
    const destStage = this.stages[n - 1];
    destStage.forEach((node) => {
      this.f[node] = { cost: 0, nextNode: null };
    });

    // Add destination initialization step
    this.steps.push({
      type: "stage_init",
      title: `Stage ${n} (Destination) - Initialization`,
      description: `
        <p>For the destination stage, the cost to reach the destination from itself is <strong>0</strong>.</p>
        <div class="formula-display">
          <p>f<sub>${n}</sub>(${destStage.join(", ")}) = 0</p>
        </div>
        <p>This is our base case. Now we work backwards through each stage.</p>
      `,
      currentStage: n,
      currentNode: null,
      dpState: this.cloneDPState(),
      highlightEdges: [],
      highlightNodes: destStage,
      stageTable: this.generateStageTable(n, destStage),
    });

    // Process stages from n-1 down to 1 (backward recursion)
    for (let k = n - 1; k >= 1; k--) {
      const currentStageNodes = this.stages[k - 1]; // 0-indexed
      const nextStageNodes = this.stages[k]; // 0-indexed

      // Add stage start step
      this.steps.push({
        type: "stage_start",
        title: `Stage ${k} - Begin Computation`,
        description: `
          <p>Now computing <strong>f<sub>${k}</sub>(x<sub>${k}</sub>)</strong> for all nodes in Stage ${k}: <strong>${currentStageNodes.join(
          ", "
        )}</strong></p>
          <p>We will find the minimum cost to reach the destination from each node by considering all possible next nodes in Stage ${
            k + 1
          }: <strong>${nextStageNodes.join(", ")}</strong></p>
          <div class="formula-display">
            <p>f<sub>${k}</sub>(x<sub>${k}</sub>) = min<sub>x<sub>${
          k + 1
        }</sub></sub> { d(x<sub>${k}</sub>, x<sub>${k + 1}</sub>) + f<sub>${
          k + 1
        }</sub>(x<sub>${k + 1}</sub>) }</p>
          </div>
        `,
        currentStage: k,
        currentNode: null,
        dpState: this.cloneDPState(),
        highlightEdges: [],
        highlightNodes: currentStageNodes,
      });

      // Process each node in current stage
      for (const node of currentStageNodes) {
        const calculations = [];
        let minCost = Infinity;
        let optimalNext = null;

        // Get all outgoing edges from this node
        const outEdges = this.adj[node] || [];

        // Calculate cost for each possible next node
        for (const edge of outEdges) {
          const nextNode = edge.to;
          const edgeCost = edge.cost;

          // Only consider nodes in the next stage
          if (!nextStageNodes.includes(nextNode)) continue;

          const nextCost = this.f[nextNode] ? this.f[nextNode].cost : Infinity;
          const totalCost = edgeCost + nextCost;

          calculations.push({
            nextNode,
            edgeCost,
            nextCost,
            totalCost,
            formula: `d(${node}, ${nextNode}) + f<sub>${
              k + 1
            }</sub>(${nextNode}) = ${edgeCost} + ${nextCost} = ${totalCost}`,
          });

          if (totalCost < minCost) {
            minCost = totalCost;
            optimalNext = nextNode;
          }
        }

        // Handle case where no edges exist (use M = infinity)
        if (calculations.length === 0) {
          minCost = Infinity;
          optimalNext = null;
        }

        // Store result
        this.f[node] = { cost: minCost, nextNode: optimalNext };

        // Mark the chosen calculation
        calculations.forEach((calc) => {
          calc.isChosen = calc.nextNode === optimalNext;
        });

        // Add calculation step
        this.steps.push({
          type: "node_calculation",
          title: `Stage ${k}: Computing f<sub>${k}</sub>(${node})`,
          description: this.generateNodeCalculationDescription(
            k,
            node,
            calculations,
            minCost,
            optimalNext
          ),
          currentStage: k,
          currentNode: node,
          dpState: this.cloneDPState(),
          highlightEdges: outEdges
            .filter((e) => nextStageNodes.includes(e.to))
            .map((e) => `${node}-${e.to}`),
          highlightNodes: [node],
          calculations,
          result: { node, cost: minCost, optimalNext },
        });
      }

      // Add stage completion step with full table
      this.steps.push({
        type: "stage_complete",
        title: `Stage ${k} - Complete`,
        description: `
          <p>Completed all calculations for Stage ${k}.</p>
          <p>Summary of results:</p>
        `,
        currentStage: k,
        currentNode: null,
        dpState: this.cloneDPState(),
        highlightEdges: [],
        highlightNodes: currentStageNodes,
        stageTable: this.generateStageTable(k, currentStageNodes),
      });
    }

    // Find optimal path by forward tracing
    this.traceOptimalPath();

    // Add optimal value found step
    const sourceNode = this.stages[0][0];
    this.steps.push({
      type: "optimal_found",
      title: "Optimal Value Found",
      description: `
        <p>The backward recursion is complete!</p>
        <p>The <strong>minimum cost</strong> from source node <strong>${sourceNode}</strong> to destination is:</p>
        <div class="formula-display" style="text-align: center; font-size: 1.5rem;">
          <strong>f<sub>1</sub>(${sourceNode}) = ${this.f[sourceNode].cost}</strong>
        </div>
        <p style="margin-top: 1rem;">Now we trace forward to find the optimal path...</p>
      `,
      currentStage: 1,
      currentNode: sourceNode,
      dpState: this.cloneDPState(),
      highlightEdges: [],
      highlightNodes: [sourceNode],
    });

    // Add path tracing steps
    this.addPathTracingSteps();

    // Add final solution step
    this.steps.push({
      type: "solution",
      title: "Optimal Solution",
      description: this.generateSolutionDescription(),
      currentStage: null,
      currentNode: null,
      dpState: this.cloneDPState(),
      highlightEdges: this.getOptimalPathEdges(),
      highlightNodes: this.shortestPath,
      solution: {
        path: this.shortestPath,
        cost: this.shortestCost,
        pathDetails: this.getPathDetails(),
      },
    });

    return {
      shortestPath: this.shortestPath,
      shortestCost: this.shortestCost,
      f: this.f,
      steps: this.steps,
    };
  }

  /**
   * Trace optimal path from source to destination
   */
  traceOptimalPath() {
    const sourceNode = this.stages[0][0];
    this.shortestPath = [sourceNode];
    this.shortestCost = this.f[sourceNode].cost;

    let current = sourceNode;
    while (this.f[current] && this.f[current].nextNode) {
      current = this.f[current].nextNode;
      this.shortestPath.push(current);
    }
  }

  /**
   * Add steps for path tracing
   */
  addPathTracingSteps() {
    let current = this.stages[0][0];
    let stageNum = 1;
    const pathSoFar = [current];
    const edgesSoFar = [];

    while (this.f[current] && this.f[current].nextNode) {
      const nextNode = this.f[current].nextNode;
      const edgeCost = this.getEdgeCost(current, nextNode);
      edgesSoFar.push(`${current}-${nextNode}`);

      this.steps.push({
        type: "path_trace",
        title: `Forward Trace: Stage ${stageNum} → Stage ${stageNum + 1}`,
        description: `
          <p>At node <strong>${current}</strong> (Stage ${stageNum}):</p>
          <p>The optimal decision x<sub>${stageNum}</sub>* = <strong>${nextNode}</strong></p>
          <p>Edge cost: d(${current}, ${nextNode}) = <strong>${edgeCost}</strong></p>
          <div class="formula-display">
            <p>Path so far: ${pathSoFar.join(
              " → "
            )} → <strong>${nextNode}</strong></p>
          </div>
        `,
        currentStage: stageNum,
        currentNode: current,
        dpState: this.cloneDPState(),
        highlightEdges: [...edgesSoFar],
        highlightNodes: [...pathSoFar, nextNode],
        pathTrace: { from: current, to: nextNode, cost: edgeCost },
      });

      pathSoFar.push(nextNode);
      current = nextNode;
      stageNum++;
    }
  }

  /**
   * Generate problem description
   */
  generateProblemDescription() {
    let desc =
      '<p><strong>Network Structure:</strong></p><ul style="margin-left: 1.5rem; margin-top: 0.5rem;">';

    this.stages.forEach((stage, i) => {
      desc += `<li>Stage ${i + 1}: ${stage.join(", ")}${
        i === 0
          ? " (Source)"
          : i === this.stages.length - 1
          ? " (Destination)"
          : ""
      }</li>`;
    });

    desc += "</ul>";
    desc +=
      '<p style="margin-top: 1rem;"><strong>Edges:</strong></p><div style="display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem;">';

    Object.entries(this.edges).forEach(([edge, cost]) => {
      desc += `<span style="background: rgba(59, 130, 246, 0.2); padding: 0.25rem 0.5rem; border-radius: 4px;">${edge}: ${cost}</span>`;
    });

    desc += "</div>";
    desc += `<p style="margin-top: 1rem;"><strong>Objective:</strong> Find the shortest path from ${
      this.stages[0][0]
    } to ${this.stages[this.numStages - 1].join(" or ")}</p>`;

    return desc;
  }

  /**
   * Generate node calculation description
   */
  generateNodeCalculationDescription(
    k,
    node,
    calculations,
    minCost,
    optimalNext
  ) {
    let desc = `<p>Computing minimum cost from node <strong>${node}</strong> to destination:</p>`;
    desc += '<div class="formula-display">';
    desc += `<p>f<sub>${k}</sub>(${node}) = min { d(${node}, x<sub>${
      k + 1
    }</sub>) + f<sub>${k + 1}</sub>(x<sub>${k + 1}</sub>) }</p>`;
    desc += "</div>";

    if (calculations.length === 0) {
      desc +=
        '<p style="color: var(--danger-color);">No outgoing edges from this node. Cost = ∞ (M)</p>';
    } else {
      desc +=
        '<p style="margin-top: 1rem;"><strong>Evaluating all options:</strong></p>';
    }

    return desc;
  }

  /**
   * Generate stage table for display
   */
  generateStageTable(k, nodes) {
    const nextStageNum = k + 1;
    const nextStageNodes = k < this.numStages ? this.stages[k] : [];

    const table = {
      stageNum: k,
      headers: [],
      rows: [],
    };

    // For destination stage
    if (k === this.numStages) {
      table.headers = [
        `x<sub>${k}</sub>`,
        `f<sub>${k}</sub>(x<sub>${k}</sub>)`,
        `x<sub>${k}</sub>*`,
      ];
      nodes.forEach((node) => {
        table.rows.push({
          node,
          calculations: [],
          minCost: 0,
          optimalNext: "-",
        });
      });
      return table;
    }

    // Build headers: x_k, then each x_{k+1} option, then f_k(x_k), then x_k*
    table.headers = [`x<sub>${k}</sub>`];

    // Add column for each next stage node
    nextStageNodes.forEach((nextNode) => {
      table.headers.push(`x<sub>${nextStageNum}</sub>=${nextNode}`);
    });

    table.headers.push(`f<sub>${k}</sub>(x<sub>${k}</sub>)`);
    table.headers.push(`x<sub>${k}</sub>*`);

    // Build rows
    nodes.forEach((node) => {
      const row = {
        node,
        calculations: [],
        minCost: this.f[node] ? this.f[node].cost : Infinity,
        optimalNext: this.f[node] ? this.f[node].nextNode : "-",
      };

      // Calculate for each next node - ensure we show all columns
      nextStageNodes.forEach((nextNode) => {
        const edgeCost = this.getEdgeCost(node, nextNode);
        const nextCost = this.f[nextNode] ? this.f[nextNode].cost : Infinity;

        if (edgeCost !== Infinity && nextCost !== Infinity) {
          const totalCost = edgeCost + nextCost;
          row.calculations.push({
            nextNode,
            edgeCost,
            nextCost,
            totalCost,
            display: `${edgeCost}+${nextCost}=${totalCost}`,
            isMin: totalCost === row.minCost,
          });
        } else {
          // No edge exists - show M (infinity)
          row.calculations.push({
            nextNode,
            edgeCost: Infinity,
            nextCost: nextCost,
            totalCost: Infinity,
            display: "M",
            isMin: false,
          });
        }
      });

      table.rows.push(row);
    });

    return table;
  }

  /**
   * Get edge cost between two nodes
   */
  getEdgeCost(from, to) {
    const key = `${from}-${to}`;
    return this.edges[key] !== undefined ? this.edges[key] : Infinity;
  }

  /**
   * Get optimal path edges
   */
  getOptimalPathEdges() {
    const edges = [];
    for (let i = 0; i < this.shortestPath.length - 1; i++) {
      edges.push(`${this.shortestPath[i]}-${this.shortestPath[i + 1]}`);
    }
    return edges;
  }

  /**
   * Get path details with costs
   */
  getPathDetails() {
    const details = [];
    for (let i = 0; i < this.shortestPath.length - 1; i++) {
      const from = this.shortestPath[i];
      const to = this.shortestPath[i + 1];
      details.push({
        from,
        to,
        cost: this.getEdgeCost(from, to),
      });
    }
    return details;
  }

  /**
   * Generate solution description
   */
  generateSolutionDescription() {
    const pathStr = this.shortestPath.join(" → ");
    const details = this.getPathDetails();
    const costsStr = details.map((d) => `${d.cost}`).join(" + ");

    return `
      <div class="solution-grid">
        <div class="solution-item">
          <h4>🎯 Shortest Distance</h4>
          <div class="value">${this.shortestCost}</div>
        </div>
        <div class="solution-item">
          <h4>📏 Number of Edges</h4>
          <div class="value">${this.shortestPath.length - 1}</div>
        </div>
        <div class="solution-item">
          <h4>📍 Stages Traversed</h4>
          <div class="value">${this.shortestPath.length}</div>
        </div>
      </div>
      
      <div style="margin-top: 2rem; padding: 1.5rem; background: rgba(16, 185, 129, 0.15); border: 2px solid var(--accent-color); border-radius: 12px; text-align: center;">
        <div style="font-size: 1.5rem; margin-bottom: 1rem;">
          <strong style="color: var(--accent-color);">✓ OPTIMAL PATH FOUND</strong>
        </div>
        <div style="font-size: 1.3rem; font-weight: 600; letter-spacing: 0.05em; margin-bottom: 1rem;">
          ${pathStr}
        </div>
        <div style="color: var(--text-muted); font-size: 1.1rem;">
          Total Cost: <span style="color: var(--primary-color);">${costsStr}</span> = <strong style="color: var(--accent-color); font-size: 1.3rem;">${
      this.shortestCost
    }</strong>
        </div>
      </div>
      
      <div style="margin-top: 1.5rem; padding: 1rem; background: rgba(0, 0, 0, 0.2); border-radius: 8px;">
        <h4 style="color: var(--primary-color); margin-bottom: 0.75rem;">📊 Path Breakdown:</h4>
        <table style="width: 100%; border-collapse: collapse;">
          <tr style="color: var(--text-muted); font-size: 0.85rem;">
            <th style="padding: 0.5rem; text-align: left; border-bottom: 1px solid var(--glass-border);">Stage</th>
            <th style="padding: 0.5rem; text-align: left; border-bottom: 1px solid var(--glass-border);">From → To</th>
            <th style="padding: 0.5rem; text-align: right; border-bottom: 1px solid var(--glass-border);">Edge Cost</th>
          </tr>
          ${details
            .map(
              (d, i) => `
            <tr>
              <td style="padding: 0.5rem;">${i + 1} → ${i + 2}</td>
              <td style="padding: 0.5rem;"><strong>${
                d.from
              }</strong> → <strong>${d.to}</strong></td>
              <td style="padding: 0.5rem; text-align: right; color: var(--accent-color); font-weight: 600;">${
                d.cost
              }</td>
            </tr>
          `
            )
            .join("")}
          <tr style="border-top: 2px solid var(--accent-color);">
            <td colspan="2" style="padding: 0.5rem; font-weight: 600;">Total Distance:</td>
            <td style="padding: 0.5rem; text-align: right; color: var(--accent-color); font-weight: 700; font-size: 1.2rem;">${
              this.shortestCost
            }</td>
          </tr>
        </table>
      </div>
    `;
  }

  /**
   * Clone current DP state for snapshots
   */
  cloneDPState() {
    const clone = {};
    Object.entries(this.f).forEach(([node, data]) => {
      clone[node] = { ...data };
    });
    return clone;
  }

  /**
   * Parse input and create solver
   */
  static parseInput(stageInputs) {
    const stages = [];
    const edges = {};

    stageInputs.forEach((input, index) => {
      // Parse nodes
      const nodes = input.nodes
        .split(",")
        .map((n) => n.trim())
        .filter((n) => n);
      stages.push(nodes);

      // Parse edges (except for last stage which is destination)
      if (input.edges) {
        const edgeStrings = input.edges
          .split(",")
          .map((e) => e.trim())
          .filter((e) => e);
        edgeStrings.forEach((edgeStr) => {
          const match = edgeStr.match(/([A-Za-z0-9]+)-([A-Za-z0-9]+):(\d+)/);
          if (match) {
            const [, from, to, cost] = match;
            edges[`${from}-${to}`] = parseInt(cost);
          }
        });
      }
    });

    return new ShortestPathSolver(stages, edges);
  }

  /**
   * Load example problem (from the handwritten notes - 5 stage network)
   * Network: A → (B,C,D,E) → (F,G,H) → (I,J,K) → L
   */
  static getExampleProblem() {
    return [
      { nodes: "A", edges: "A-B:17, A-C:19, A-D:18, A-E:20" },
      {
        nodes: "B, C, D, E",
        edges:
          "B-F:20, B-G:13, B-H:15, C-F:12, C-G:15, C-H:20, D-F:17, D-G:18, D-H:16, E-F:22, E-G:14, E-H:18",
      },
      {
        nodes: "F, G, H",
        edges:
          "F-I:10, F-J:12, F-K:18, G-I:15, G-J:10, G-K:15, H-I:12, H-J:20, H-K:18",
      },
      { nodes: "I, J, K", edges: "I-L:9, J-L:8, K-L:7" },
      { nodes: "L", edges: "" },
    ];
  }

  /**
   * Generate a random valid shortest path problem
   */
  static generateRandomProblem() {
    // Random number of stages between 4 and 6
    const numStages = Math.floor(Math.random() * 3) + 4;

    // Node names generator
    const getNodeName = (stageIndex, nodeIndex) => {
      // Use letters: Stage 1 = A, Stage 2 = B,C,D, Stage 3 = E,F,G, etc.
      const baseCharCode = 65; // 'A'
      let offset = 0;
      for (let i = 0; i < stageIndex; i++) {
        offset += i === 0 ? 1 : Math.floor(Math.random() * 2) + 2;
      }
      return String.fromCharCode(baseCharCode + offset + nodeIndex);
    };

    // Generate stage structure
    const stageStructure = [];
    let currentChar = 65; // 'A'

    // First stage: 1 node (source)
    stageStructure.push([String.fromCharCode(currentChar)]);
    currentChar++;

    // Middle stages: 2-4 nodes each
    for (let i = 1; i < numStages - 1; i++) {
      const numNodes = Math.floor(Math.random() * 3) + 2; // 2 to 4 nodes
      const nodes = [];
      for (let j = 0; j < numNodes; j++) {
        if (currentChar <= 90) {
          // Up to 'Z'
          nodes.push(String.fromCharCode(currentChar));
          currentChar++;
        }
      }
      stageStructure.push(nodes);
    }

    // Last stage: 1 node (destination)
    stageStructure.push([String.fromCharCode(currentChar)]);

    // Generate edges between consecutive stages
    const result = [];

    for (let i = 0; i < stageStructure.length; i++) {
      const currentNodes = stageStructure[i];
      const nodesStr = currentNodes.join(", ");

      if (i === stageStructure.length - 1) {
        // Destination stage - no outgoing edges
        result.push({ nodes: nodesStr, edges: "" });
      } else {
        // Generate edges to next stage
        const nextNodes = stageStructure[i + 1];
        const edges = [];

        // For each node in current stage
        currentNodes.forEach((fromNode) => {
          // Connect to most or all nodes in next stage
          nextNodes.forEach((toNode) => {
            // 80% chance to have an edge (ensure connectivity)
            if (Math.random() < 0.8 || edges.length === 0) {
              // Random cost between 5 and 25
              const cost = Math.floor(Math.random() * 21) + 5;
              edges.push(`${fromNode}-${toNode}:${cost}`);
            }
          });
        });

        // Ensure at least one path exists from source to destination
        // Make sure each node in current stage has at least one outgoing edge
        currentNodes.forEach((fromNode) => {
          const hasEdge = edges.some((e) => e.startsWith(`${fromNode}-`));
          if (!hasEdge) {
            const toNode =
              nextNodes[Math.floor(Math.random() * nextNodes.length)];
            const cost = Math.floor(Math.random() * 21) + 5;
            edges.push(`${fromNode}-${toNode}:${cost}`);
          }
        });

        // Make sure each node in next stage has at least one incoming edge
        nextNodes.forEach((toNode) => {
          const hasEdge = edges.some((e) => e.includes(`-${toNode}:`));
          if (!hasEdge) {
            const fromNode =
              currentNodes[Math.floor(Math.random() * currentNodes.length)];
            const cost = Math.floor(Math.random() * 21) + 5;
            edges.push(`${fromNode}-${toNode}:${cost}`);
          }
        });

        result.push({ nodes: nodesStr, edges: edges.join(", ") });
      }
    }

    return result;
  }
}

// Export for browser
if (typeof window !== "undefined") {
  window.ShortestPathSolver = ShortestPathSolver;
}
