/**
 * Travelling Salesman Problem Solver
 * Using Dynamic Programming with Bitmask
 * Includes step-by-step visualization and branch & bound tree generation
 */

class TSPSolver {
  constructor(distanceMatrix, cityLabels, startCity = 0) {
    this.n = distanceMatrix.length;
    this.dist = distanceMatrix;
    this.cityLabels = cityLabels;
    this.startCity = startCity;

    // DP table: dp[mask][i] = min cost to reach city i with visited cities = mask
    this.dp = {};

    // Parent tracking for path reconstruction
    this.parent = {};

    // Steps for visualization
    this.steps = [];

    // Tree nodes for branch & bound visualization
    this.treeNodes = [];
    this.treeEdges = [];
    this.nodeId = 0;

    // Solution
    this.optimalTour = [];
    this.optimalCost = Infinity;
  }

  /**
   * Solve TSP using Dynamic Programming
   */
  solve() {
    const n = this.n;
    const start = this.startCity;
    const INF = Infinity;

    // Add initialization step
    this.steps.push({
      type: "init",
      title: "Problem Initialization",
      description: this.generateProblemDescription(),
      dpState: {},
      treeHighlight: [],
      currentCalc: null,
    });

    // Add formula explanation
    this.steps.push({
      type: "formula",
      title: "Dynamic Programming Formulation",
      description: `
        <div class="formula-box">
          <p><strong>Define:</strong> f(i, S) = minimum cost to reach city ${this.cityLabels[start]} starting from city i, 
          having visited exactly the cities in set S</p>
          <p style="margin-top: 1rem;"><strong>Recurrence:</strong></p>
          <p class="formula">f(x<sub>i</sub>, S\\{x<sub>i</sub>}) = min<sub>x<sub>j</sub>∈S</sub> { d(x<sub>i</sub>, x<sub>j</sub>) + f(x<sub>j</sub>, S\\{x<sub>i</sub>, x<sub>j</sub>}) }</p>
          <p style="margin-top: 1rem;"><strong>Base Case:</strong></p>
          <p class="formula">f(i, ∅) = d(i, ${this.cityLabels[start]}) for returning to start</p>
        </div>
      `,
      dpState: {},
      treeHighlight: [],
      currentCalc: null,
    });

    // Create root node for tree
    const rootNode = {
      id: this.nodeId++,
      city: this.cityLabels[start],
      cityIndex: start,
      visited: [start],
      visitedSet: this.setToString([start]),
      cost: 0,
      level: 0,
      children: [],
      isOptimal: false,
      isPruned: false,
      parent: null,
    };
    this.treeNodes.push(rootNode);

    // Base case: from each city back to start
    const allVisited = (1 << n) - 1;

    // Initialize base cases: cost to return to start from each city
    this.steps.push({
      type: "base_case",
      title: "Base Case: Return Costs",
      description: this.generateBaseCaseDescription(),
      dpState: {},
      treeHighlight: [],
      currentCalc: null,
    });

    // Build solution using recursive approach with memoization
    // But generate tree structure for visualization
    this.buildTree(rootNode, 1 << start);

    // Now solve using DP
    const result = this.solveDPIterative();

    // Trace back optimal path
    this.traceOptimalPath();

    // Mark optimal path in tree
    this.markOptimalPath();

    // Add final solution step
    this.steps.push({
      type: "solution",
      title: "🎯 Optimal Solution Found",
      description: this.generateSolutionDescription(),
      dpState: this.dp,
      treeHighlight: this.getOptimalTreeNodes(),
      currentCalc: null,
      solution: {
        tour: this.optimalTour,
        cost: this.optimalCost,
      },
    });

    return {
      tour: this.optimalTour,
      cost: this.optimalCost,
      steps: this.steps,
      treeNodes: this.treeNodes,
      treeEdges: this.treeEdges,
    };
  }

  /**
   * Build branch and bound tree structure
   */
  buildTree(parentNode, visitedMask) {
    const n = this.n;
    const currentCity = parentNode.cityIndex;

    // If all cities visited, add return edge
    if (visitedMask === (1 << n) - 1) {
      const returnCost = this.dist[currentCity][this.startCity];
      if (returnCost !== Infinity) {
        const returnNode = {
          id: this.nodeId++,
          city: this.cityLabels[this.startCity],
          cityIndex: this.startCity,
          visited: [...parentNode.visited, this.startCity],
          visitedSet: this.setToString([...parentNode.visited, this.startCity]),
          cost: parentNode.cost + returnCost,
          level: parentNode.level + 1,
          children: [],
          isOptimal: false,
          isPruned: false,
          isLeaf: true,
          parent: parentNode.id,
        };

        parentNode.children.push(returnNode.id);
        this.treeNodes.push(returnNode);
        this.treeEdges.push({
          from: parentNode.id,
          to: returnNode.id,
          cost: returnCost,
        });
      }
      return;
    }

    // Try each unvisited city
    for (let nextCity = 0; nextCity < n; nextCity++) {
      if (visitedMask & (1 << nextCity)) continue; // Already visited

      const edgeCost = this.dist[currentCity][nextCity];
      if (edgeCost === Infinity) continue; // No edge

      const newMask = visitedMask | (1 << nextCity);
      const newCost = parentNode.cost + edgeCost;

      const childNode = {
        id: this.nodeId++,
        city: this.cityLabels[nextCity],
        cityIndex: nextCity,
        visited: [...parentNode.visited, nextCity],
        visitedSet: this.setToString([...parentNode.visited, nextCity]),
        cost: newCost,
        level: parentNode.level + 1,
        children: [],
        isOptimal: false,
        isPruned: false,
        parent: parentNode.id,
      };

      parentNode.children.push(childNode.id);
      this.treeNodes.push(childNode);
      this.treeEdges.push({
        from: parentNode.id,
        to: childNode.id,
        cost: edgeCost,
      });

      // Recursively build subtree
      this.buildTree(childNode, newMask);
    }
  }

  /**
   * Solve using iterative DP
   */
  solveDPIterative() {
    const n = this.n;
    const start = this.startCity;
    const INF = Infinity;

    // dp[mask][i] = min cost to be at city i with visited set = mask
    // We use strings for mask to handle larger cases

    // Initialize: start at starting city
    const startMask = 1 << start;
    this.dp[`${startMask}_${start}`] = 0;

    // Process all subsets by size
    for (let size = 1; size < n; size++) {
      // Generate all subsets of given size that include start city
      const subsets = this.getSubsetsOfSize(n, size + 1, start);

      for (const mask of subsets) {
        // For each city in the subset (except start for intermediate steps)
        for (let last = 0; last < n; last++) {
          if (!(mask & (1 << last))) continue;
          if (last === start && size < n - 1) continue; // Can only end at start when all visited

          const key = `${mask}_${last}`;
          if (this.dp[key] === undefined) this.dp[key] = INF;

          // Try all previous cities
          const prevMask = mask ^ (1 << last);
          if (prevMask === 0) continue;

          for (let prev = 0; prev < n; prev++) {
            if (!(prevMask & (1 << prev))) continue;

            const prevKey = `${prevMask}_${prev}`;
            if (this.dp[prevKey] === undefined) continue;

            const edgeCost = this.dist[prev][last];
            if (edgeCost === INF) continue;

            const newCost = this.dp[prevKey] + edgeCost;

            if (newCost < this.dp[key]) {
              this.dp[key] = newCost;
              this.parent[key] = { mask: prevMask, city: prev };

              // Add step for significant calculations
              if (size >= n - 2) {
                this.addCalculationStep(mask, last, prev, edgeCost, newCost);
              }
            }
          }
        }
      }
    }

    // Find minimum cost to complete tour (return to start)
    const fullMask = (1 << n) - 1;
    let minCost = INF;
    let lastCity = -1;

    for (let last = 0; last < n; last++) {
      if (last === start) continue;

      const key = `${fullMask}_${last}`;
      if (this.dp[key] === undefined) continue;

      const returnCost = this.dist[last][start];
      if (returnCost === INF) continue;

      const totalCost = this.dp[key] + returnCost;

      if (totalCost < minCost) {
        minCost = totalCost;
        lastCity = last;
      }
    }

    this.optimalCost = minCost;
    return { cost: minCost, lastCity };
  }

  /**
   * Add calculation step for visualization
   */
  addCalculationStep(mask, current, prev, edgeCost, totalCost) {
    const visitedCities = this.maskToCities(mask);
    const prevCities = this.maskToCities(mask ^ (1 << current));

    this.steps.push({
      type: "calculation",
      title: `Computing f(${this.cityLabels[current]}, {${visitedCities
        .map((c) => this.cityLabels[c])
        .join(",")}})`,
      description: `
        <p>Current city: <strong>${this.cityLabels[current]}</strong></p>
        <p>Visited set: {${visitedCities
          .map((c) => this.cityLabels[c])
          .join(", ")}}</p>
        <p>Coming from: <strong>${this.cityLabels[prev]}</strong></p>
        <div class="formula-box">
          <p>f(${this.cityLabels[current]}, {${visitedCities
        .map((c) => this.cityLabels[c])
        .join(",")}}) = 
          d(${this.cityLabels[prev]}, ${this.cityLabels[current]}) + f(${
        this.cityLabels[prev]
      }, {${prevCities.map((c) => this.cityLabels[c]).join(",")}})</p>
          <p class="formula">= ${edgeCost} + ${
        totalCost - edgeCost
      } = <strong>${totalCost}</strong></p>
        </div>
      `,
      dpState: { ...this.dp },
      currentCalc: {
        mask,
        city: current,
        prevCity: prev,
        cost: totalCost,
      },
    });
  }

  /**
   * Trace back optimal path
   */
  traceOptimalPath() {
    const n = this.n;
    const start = this.startCity;
    const fullMask = (1 << n) - 1;

    // Find the last city before returning to start
    let lastCity = -1;
    let minCost = Infinity;

    for (let last = 0; last < n; last++) {
      if (last === start) continue;

      const key = `${fullMask}_${last}`;
      if (this.dp[key] === undefined) continue;

      const returnCost = this.dist[last][start];
      if (returnCost === Infinity) continue;

      const totalCost = this.dp[key] + returnCost;
      if (totalCost < minCost) {
        minCost = totalCost;
        lastCity = last;
      }
    }

    // Trace back path
    this.optimalTour = [];
    let currentMask = fullMask;
    let currentCity = lastCity;

    while (currentMask !== 1 << start) {
      this.optimalTour.push(currentCity);

      const key = `${currentMask}_${currentCity}`;
      const parent = this.parent[key];

      if (!parent) break;

      currentMask = parent.mask;
      currentCity = parent.city;
    }

    this.optimalTour.push(start);
    this.optimalTour.reverse();
    this.optimalTour.push(start); // Return to start
  }

  /**
   * Mark optimal path in tree
   */
  markOptimalPath() {
    // Find leaf nodes that match optimal tour
    const optimalVisited = this.optimalTour.slice(0, -1); // Remove return to start

    for (const node of this.treeNodes) {
      if (node.isLeaf && node.cost === this.optimalCost) {
        // Trace back to root and mark as optimal
        let current = node;
        while (current) {
          current.isOptimal = true;
          const parentNode = this.treeNodes.find(
            (n) => n.id === current.parent
          );
          current = parentNode;
        }
      }
    }

    // Mark optimal edges
    for (const edge of this.treeEdges) {
      const fromNode = this.treeNodes.find((n) => n.id === edge.from);
      const toNode = this.treeNodes.find((n) => n.id === edge.to);
      if (fromNode && toNode && fromNode.isOptimal && toNode.isOptimal) {
        edge.isOptimal = true;
      }
    }
  }

  /**
   * Helper: Convert mask to array of cities
   */
  maskToCities(mask) {
    const cities = [];
    for (let i = 0; i < this.n; i++) {
      if (mask & (1 << i)) cities.push(i);
    }
    return cities;
  }

  /**
   * Helper: Get subsets of given size containing start
   */
  getSubsetsOfSize(n, size, mustInclude) {
    const result = [];

    const generate = (start, current, count) => {
      if (count === size) {
        if (current & (1 << mustInclude)) {
          result.push(current);
        }
        return;
      }
      if (start >= n) return;
      if (n - start < size - count) return;

      generate(start + 1, current | (1 << start), count + 1);
      generate(start + 1, current, count);
    };

    generate(0, 0, 0);
    return result;
  }

  /**
   * Helper: Convert set array to string representation
   */
  setToString(arr) {
    return "{" + arr.map((i) => this.cityLabels[i]).join(",") + "}";
  }

  /**
   * Get optimal tree nodes for highlighting
   */
  getOptimalTreeNodes() {
    return this.treeNodes.filter((n) => n.isOptimal).map((n) => n.id);
  }

  /**
   * Generate problem description
   */
  generateProblemDescription() {
    let html = `<p><strong>Cities:</strong> ${this.cityLabels.join(", ")}</p>`;
    html += `<p><strong>Starting City:</strong> ${
      this.cityLabels[this.startCity]
    }</p>`;
    html += `<p><strong>Objective:</strong> Find the shortest tour visiting all cities exactly once and returning to ${
      this.cityLabels[this.startCity]
    }</p>`;

    html +=
      '<p style="margin-top: 1rem;"><strong>Distance Matrix:</strong></p>';
    html += '<table class="dp-table" style="font-size: 0.85rem;">';
    html += "<tr><th></th>";
    for (const label of this.cityLabels) {
      html += `<th>${label}</th>`;
    }
    html += "</tr>";

    for (let i = 0; i < this.n; i++) {
      html += `<tr><th>${this.cityLabels[i]}</th>`;
      for (let j = 0; j < this.n; j++) {
        const val = this.dist[i][j];
        const display = val === Infinity ? "∞" : val;
        const cls = i === j ? 'class="diagonal"' : "";
        html += `<td ${cls}>${display}</td>`;
      }
      html += "</tr>";
    }
    html += "</table>";

    return html;
  }

  /**
   * Generate base case description
   */
  generateBaseCaseDescription() {
    let html =
      "<p>For the base case, we need the cost of returning to the starting city from each other city:</p>";
    html += '<ul style="margin: 1rem 0; padding-left: 1.5rem;">';

    for (let i = 0; i < this.n; i++) {
      if (i === this.startCity) continue;
      const cost = this.dist[i][this.startCity];
      const display = cost === Infinity ? "∞" : cost;
      html += `<li>d(${this.cityLabels[i]}, ${
        this.cityLabels[this.startCity]
      }) = ${display}</li>`;
    }

    html += "</ul>";
    return html;
  }

  /**
   * Generate solution description
   */
  generateSolutionDescription() {
    const tourStr = this.optimalTour.map((i) => this.cityLabels[i]).join(" → ");

    // Calculate individual edge costs
    const edgeCosts = [];
    for (let i = 0; i < this.optimalTour.length - 1; i++) {
      const from = this.optimalTour[i];
      const to = this.optimalTour[i + 1];
      edgeCosts.push({
        from: this.cityLabels[from],
        to: this.cityLabels[to],
        cost: this.dist[from][to],
      });
    }

    let html = `
      <div class="solution-grid">
        <div class="solution-item highlight">
          <h4>🎯 Minimum Tour Cost</h4>
          <div class="value">${this.optimalCost}</div>
        </div>
        <div class="solution-item">
          <h4>📍 Cities Visited</h4>
          <div class="value">${this.n}</div>
        </div>
        <div class="solution-item">
          <h4>🛣️ Edges in Tour</h4>
          <div class="value">${this.optimalTour.length - 1}</div>
        </div>
      </div>
      
      <div class="tour-display">
    `;

    for (let i = 0; i < this.optimalTour.length; i++) {
      const city = this.cityLabels[this.optimalTour[i]];
      const isStart = i === 0 || i === this.optimalTour.length - 1;
      html += `<div class="tour-city ${isStart ? "start" : ""}">${city}</div>`;

      if (i < this.optimalTour.length - 1) {
        const cost = this.dist[this.optimalTour[i]][this.optimalTour[i + 1]];
        html += `<span class="tour-arrow">→</span><span class="tour-cost">(${cost})</span><span class="tour-arrow">→</span>`;
      }
    }

    html += "</div>";

    // Edge breakdown
    html += `
      <div style="margin-top: 1.5rem; background: rgba(0,0,0,0.2); border-radius: 8px; padding: 1rem;">
        <h4 style="color: var(--primary-color); margin-bottom: 0.75rem;">📊 Tour Breakdown:</h4>
        <table style="width: 100%; border-collapse: collapse; font-size: 0.9rem;">
          <tr style="color: var(--text-muted);">
            <th style="padding: 0.5rem; text-align: left;">Edge</th>
            <th style="padding: 0.5rem; text-align: right;">Cost</th>
          </tr>
    `;

    let total = 0;
    for (const edge of edgeCosts) {
      html += `
        <tr>
          <td style="padding: 0.5rem;">${edge.from} → ${edge.to}</td>
          <td style="padding: 0.5rem; text-align: right; color: var(--accent-color);">${edge.cost}</td>
        </tr>
      `;
      total += edge.cost;
    }

    html += `
          <tr style="border-top: 2px solid var(--accent-color); font-weight: 600;">
            <td style="padding: 0.5rem;">Total</td>
            <td style="padding: 0.5rem; text-align: right; color: var(--accent-color); font-size: 1.1rem;">${total}</td>
          </tr>
        </table>
      </div>
    `;

    return html;
  }

  /**
   * Parse distance matrix from input
   */
  static parseMatrix(matrixInputs, cityLabels) {
    const n = cityLabels.length;
    const matrix = [];

    for (let i = 0; i < n; i++) {
      const row = [];
      for (let j = 0; j < n; j++) {
        const val = matrixInputs[i][j].trim();
        if (
          val === "" ||
          val === "∞" ||
          val.toUpperCase() === "M" ||
          val === "INF"
        ) {
          row.push(Infinity);
        } else {
          row.push(parseInt(val) || 0);
        }
      }
      matrix.push(row);
    }

    return matrix;
  }

  /**
   * Get example problem (from handwritten notes)
   */
  static getExampleProblem() {
    return {
      size: 4,
      labels: ["A", "B", "C", "D"],
      matrix: [
        [0, 16, 11, 6],
        [8, 0, 13, 16],
        [4, 7, 0, 9],
        [5, 12, 2, 0],
      ],
      startCity: 0,
    };
  }

  /**
   * Generate random TSP problem
   */
  static generateRandomProblem(size = 4) {
    const labels = [];
    for (let i = 0; i < size; i++) {
      labels.push(String.fromCharCode(65 + i)); // A, B, C, D, ...
    }

    const matrix = [];
    for (let i = 0; i < size; i++) {
      const row = [];
      for (let j = 0; j < size; j++) {
        if (i === j) {
          row.push(0);
        } else {
          // Random cost between 2 and 20
          row.push(Math.floor(Math.random() * 19) + 2);
        }
      }
      matrix.push(row);
    }

    return {
      size,
      labels,
      matrix,
      startCity: 0,
    };
  }
}

// Export for browser
if (typeof window !== "undefined") {
  window.TSPSolver = TSPSolver;
}
