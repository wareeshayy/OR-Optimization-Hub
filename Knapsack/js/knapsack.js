/**
 * Knapsack Problem Solvers
 * Supports: 0/1, Bounded, and Unbounded Knapsack
 * With optional constraints: priority, required, excluded, groups
 */

// ============================================================================
// BASE KNAPSACK SOLVER (0/1 Knapsack)
// ============================================================================
class KnapsackSolver {
  constructor(weights, values, capacity, options = {}) {
    this.weights = weights;
    this.values = values;
    this.capacity = capacity;
    this.n = weights.length;
    this.type = "zero-one";

    // Optional constraints
    this.constraints = options.constraints || {};
    this.priorities = this.constraints.priority || weights.map(() => 5);

    // Apply excluded items (set their values to -Infinity or skip them)
    this.excluded = new Set(this.constraints.excluded || []);
    this.required = new Set(this.constraints.required || []);
    this.groups = this.constraints.groups || [];

    // DP table: K[i][w] = max value using items 0..i-1 with capacity w
    this.dp = [];

    // Steps for visualization
    this.steps = [];

    // Final solution
    this.maxValue = 0;
    this.selectedItems = [];
    this.selectedCounts = {}; // For bounded/unbounded: how many of each item
    this.totalWeight = 0;
  }

  /**
   * Pre-process: Handle required items
   */
  preprocessRequired() {
    let usedCapacity = 0;
    let requiredValue = 0;
    const requiredItems = [];

    for (const itemNum of this.required) {
      const idx = itemNum - 1;
      if (idx >= 0 && idx < this.n && !this.excluded.has(itemNum)) {
        usedCapacity += this.weights[idx];
        requiredValue += this.values[idx];
        requiredItems.push(itemNum);
      }
    }

    return { usedCapacity, requiredValue, requiredItems };
  }

  /**
   * Check if adding item violates group constraints
   */
  checkGroupConstraints(selectedItems, itemToAdd) {
    for (const group of this.groups) {
      const groupItems = new Set(group.items);
      if (groupItems.has(itemToAdd)) {
        let countInGroup = 0;
        for (const item of selectedItems) {
          if (groupItems.has(item)) countInGroup++;
        }
        if (countInGroup >= group.maxFromGroup) {
          return false; // Would violate group constraint
        }
      }
    }
    return true;
  }

  /**
   * Solve the 0/1 knapsack problem with step tracking
   */
  solve() {
    const n = this.n;
    const W = this.capacity;

    // Handle required items first
    const { usedCapacity, requiredValue, requiredItems } =
      this.preprocessRequired();
    const remainingCapacity = W - usedCapacity;

    if (remainingCapacity < 0) {
      this.steps.push({
        type: "error",
        title: "Infeasible Problem",
        description: `Required items exceed capacity! Required weight: ${usedCapacity}, Capacity: ${W}`,
        dpSnapshot: [],
        currentCell: null,
        comparingCells: [],
      });
      return {
        maxValue: 0,
        selectedItems: [],
        totalWeight: 0,
        dp: [],
        steps: this.steps,
        error: "Required items exceed capacity",
      };
    }

    // Initialize DP table with zeros
    for (let i = 0; i <= n; i++) {
      this.dp[i] = new Array(W + 1).fill(0);
    }

    // Add initialization step
    this.steps.push({
      type: "init",
      title: "Initialize DP Table",
      description: `Create a ${n + 1} × ${W + 1
        } table. Rows represent items (0 to ${n}), columns represent capacity (0 to ${W}). Row 0 and Column 0 are initialized to 0 (base cases: no items or no capacity means 0 value).${requiredItems.length > 0
          ? ` Required items [${requiredItems.join(
            ", "
          )}] will be included in final solution.`
          : ""
        }${this.excluded.size > 0
          ? ` Excluded items [${[...this.excluded].join(
            ", "
          )}] will be skipped.`
          : ""
        }`,
      dpSnapshot: this.cloneDP(),
      currentCell: null,
      comparingCells: [],
    });

    // Fill the DP table
    for (let i = 1; i <= n; i++) {
      const itemIndex = i - 1;
      const itemNum = i;
      const wi = this.weights[itemIndex];
      const vi = this.values[itemIndex];

      // Skip excluded items
      if (this.excluded.has(itemNum)) {
        for (let w = 0; w <= W; w++) {
          this.dp[i][w] = this.dp[i - 1][w];
        }
        this.steps.push({
          type: "skip",
          title: `Item ${i} - Excluded`,
          description: `Item ${i} is excluded by constraint. Copying values from row above.`,
          dpSnapshot: this.cloneDP(),
          currentCell: { row: i, col: W },
          comparingCells: [],
        });
        continue;
      }

      // Skip required items (they'll be added at the end)
      if (this.required.has(itemNum)) {
        for (let w = 0; w <= W; w++) {
          this.dp[i][w] = this.dp[i - 1][w];
        }
        this.steps.push({
          type: "required",
          title: `Item ${i} - Required`,
          description: `Item ${i} is required and will be included automatically. Processing continues with remaining capacity.`,
          dpSnapshot: this.cloneDP(),
          currentCell: { row: i, col: W },
          comparingCells: [],
        });
        continue;
      }

      for (let w = 0; w <= W; w++) {
        if (w === 0) {
          this.dp[i][w] = 0;
          continue;
        }

        const skipValue = this.dp[i - 1][w];

        if (wi > w) {
          // Item too heavy, must skip
          this.dp[i][w] = skipValue;

          this.steps.push({
            type: "fill",
            title: `Item ${i} at Capacity ${w}`,
            description: `Item ${i} has weight ${wi}, but current capacity is only ${w}. Since w${i} (${wi}) > w (${w}), we CANNOT include this item. We take the value from the cell above: K[${i - 1
              }][${w}] = ${skipValue}.`,
            dpSnapshot: this.cloneDP(),
            currentCell: { row: i, col: w },
            comparingCells: [{ row: i - 1, col: w, label: "Skip (from above)" }],
            calculation: {
              item: i,
              weight: wi,
              value: vi,
              capacity: w,
              canInclude: false,
              skipValue: skipValue,
              takeValue: null,
              result: skipValue,
              chosen: "skip",
            },
          });
        } else {
          // Can include item - choose max of skip or take
          const takeValue = vi + this.dp[i - 1][w - wi];
          this.dp[i][w] = Math.max(skipValue, takeValue);

          // Use priority as tiebreaker
          let chosen;
          if (takeValue > skipValue) {
            chosen = "take";
          } else if (takeValue === skipValue) {
            // Tiebreaker: use priority
            chosen = this.priorities[itemIndex] >= 5 ? "take" : "skip";
          } else {
            chosen = "skip";
          }

          // If priorities make us prefer take when equal
          if (takeValue === skipValue && chosen === "take") {
            this.dp[i][w] = takeValue;
          }

          this.steps.push({
            type: "fill",
            title: `Item ${i} at Capacity ${w}`,
            description: `Item ${i} has weight ${wi} and value ${vi}. Current capacity is ${w}. Since w${i} (${wi}) ≤ w (${w}), we CAN include this item. We compare: Skip = K[${i - 1
              }][${w}] = ${skipValue} vs Take = v${i} + K[${i - 1}][${w}-${wi}] = ${vi} + K[${i - 1
              }][${w - wi}] = ${vi} + ${this.dp[i - 1][w - wi]} = ${takeValue}. Maximum = ${this.dp[i][w]
              }.`,
            dpSnapshot: this.cloneDP(),
            currentCell: { row: i, col: w },
            comparingCells: [
              { row: i - 1, col: w, label: `Skip: K[${i - 1}][${w}]` },
              {
                row: i - 1,
                col: w - wi,
                label: `Take: K[${i - 1}][${w - wi}]`,
              },
            ],
            calculation: {
              item: i,
              weight: wi,
              value: vi,
              capacity: w,
              canInclude: true,
              skipValue: skipValue,
              takeValue: takeValue,
              prevCapacity: w - wi,
              prevValue: this.dp[i - 1][w - wi],
              result: this.dp[i][w],
              chosen: chosen,
            },
          });
        }
      }
    }

    // Store max value (including required items)
    this.maxValue = this.dp[n][W] + requiredValue;

    // Add step showing optimal value found
    this.steps.push({
      type: "optimal",
      title: "Optimal Value Found",
      description: `The DP table is complete! The optimal value is K[${n}][${W}] = ${this.dp[n][W]}${requiredValue > 0 ? ` + ${requiredValue} (required items)` : ""
        } = ${this.maxValue}. This represents the maximum value achievable using all ${n} items with capacity ${W}.`,
      dpSnapshot: this.cloneDP(),
      currentCell: { row: n, col: W },
      comparingCells: [],
    });

    // Backtrack to find selected items
    this.backtrack(requiredItems);

    return {
      maxValue: this.maxValue,
      selectedItems: this.selectedItems,
      selectedCounts: this.selectedCounts,
      totalWeight: this.totalWeight,
      dp: this.dp,
      steps: this.steps,
    };
  }

  /**
   * Backtrack to find which items were selected
   */
  backtrack(requiredItems = []) {
    let w = this.capacity;
    let i = this.n;
    const backtrackCells = [];

    // Add required items first
    for (const itemNum of requiredItems) {
      const idx = itemNum - 1;
      this.selectedItems.unshift(itemNum);
      this.selectedCounts[itemNum] = 1;
      this.totalWeight += this.weights[idx];
      w -= this.weights[idx];
    }

    // Add backtrack start step
    this.steps.push({
      type: "backtrack_start",
      title: "Begin Backtracking",
      description: `Starting from K[${i}][${w}] = ${this.dp[i][w]}, we trace back to find which items were selected. At each step, we check if the value came from including the current item or skipping it.${requiredItems.length > 0
          ? ` Required items [${requiredItems.join(", ")}] already added.`
          : ""
        }`,
      dpSnapshot: this.cloneDP(),
      currentCell: { row: i, col: w },
      comparingCells: [],
      backtrackCells: [...backtrackCells, { row: i, col: w }],
    });

    while (i > 0 && w > 0) {
      const itemNum = i;

      // Skip excluded and required items in backtracking
      if (this.excluded.has(itemNum) || this.required.has(itemNum)) {
        i--;
        continue;
      }

      backtrackCells.push({ row: i, col: w });

      if (this.dp[i][w] !== this.dp[i - 1][w]) {
        // Item i was included
        const itemIndex = i - 1;
        this.selectedItems.unshift(i);
        this.selectedCounts[i] = 1;
        this.totalWeight += this.weights[itemIndex];

        this.steps.push({
          type: "backtrack",
          title: `Backtrack: Item ${i}`,
          description: `At K[${i}][${w}] = ${this.dp[i][w]}: Comparing with K[${i - 1
            }][${w}] = ${this.dp[i - 1][w]}. Since ${this.dp[i][w]} ≠ ${this.dp[i - 1][w]
            }, Item ${i} (weight=${this.weights[itemIndex]}, value=${this.values[itemIndex]
            }) WAS SELECTED. Move to K[${i - 1}][${w - this.weights[itemIndex]}].`,
          dpSnapshot: this.cloneDP(),
          currentCell: { row: i, col: w },
          comparingCells: [{ row: i - 1, col: w, label: "Compare" }],
          backtrackCells: [...backtrackCells],
          itemSelected: true,
          selectedItem: i,
        });

        w -= this.weights[itemIndex];
      } else {
        // Item i was not included
        this.steps.push({
          type: "backtrack",
          title: `Backtrack: Item ${i}`,
          description: `At K[${i}][${w}] = ${this.dp[i][w]}: Comparing with K[${i - 1
            }][${w}] = ${this.dp[i - 1][w]}. Since ${this.dp[i][w]} = ${this.dp[i - 1][w]
            }, Item ${i} was NOT selected. Move to K[${i - 1}][${w}].`,
          dpSnapshot: this.cloneDP(),
          currentCell: { row: i, col: w },
          comparingCells: [{ row: i - 1, col: w, label: "Compare" }],
          backtrackCells: [...backtrackCells],
          itemSelected: false,
          selectedItem: i,
        });
      }

      i--;
    }

    // Final solution step
    this.steps.push({
      type: "solution",
      title: "Solution Found!",
      description: `Backtracking complete! Selected items: [${this.selectedItems.join(
        ", "
      )}]. Total weight: ${this.totalWeight}/${this.capacity}. Maximum value: ${this.maxValue
        }.`,
      dpSnapshot: this.cloneDP(),
      currentCell: null,
      comparingCells: [],
      backtrackCells: backtrackCells,
      solution: {
        items: this.selectedItems,
        counts: this.selectedCounts,
        totalWeight: this.totalWeight,
        maxValue: this.maxValue,
      },
    });
  }

  /**
   * Clone the current DP table for snapshots
   */
  cloneDP() {
    return this.dp.map((row) => [...row]);
  }

  /**
   * Generate a random knapsack problem
   */
  static generateRandom(
    numItems = 4,
    maxWeight = 10,
    maxValue = 10,
    maxCapacity = 15
  ) {
    const weights = [];
    const values = [];
    const quantities = [];

    for (let i = 0; i < numItems; i++) {
      weights.push(Math.floor(Math.random() * maxWeight) + 1);
      values.push(Math.floor(Math.random() * maxValue) + 1);
      quantities.push(Math.floor(Math.random() * 3) + 1); // 1-3 for bounded
    }

    const capacity = Math.floor(Math.random() * (maxCapacity - 5)) + 5;

    return { weights, values, quantities, capacity };
  }
}

// ============================================================================
// BOUNDED KNAPSACK SOLVER
// ============================================================================
class BoundedKnapsackSolver extends KnapsackSolver {
  constructor(weights, values, quantities, capacity, options = {}) {
    super(weights, values, capacity, options);
    this.type = "bounded";
    this.quantities = quantities || weights.map(() => 1);

    // Apply max qty constraints from options
    if (this.constraints.maxQty) {
      for (const [itemNum, maxQty] of Object.entries(this.constraints.maxQty)) {
        const idx = parseInt(itemNum) - 1;
        if (idx >= 0 && idx < this.n) {
          this.quantities[idx] = Math.min(this.quantities[idx], maxQty);
        }
      }
    }
  }

  solve() {
    const n = this.n;
    const W = this.capacity;

    // Handle required items first
    const { usedCapacity, requiredValue, requiredItems } =
      this.preprocessRequired();

    if (usedCapacity > W) {
      this.steps.push({
        type: "error",
        title: "Infeasible Problem",
        description: `Required items exceed capacity!`,
        dpSnapshot: [],
        currentCell: null,
        comparingCells: [],
      });
      return {
        maxValue: 0,
        selectedItems: [],
        totalWeight: 0,
        dp: [],
        steps: this.steps,
        error: "Required items exceed capacity",
      };
    }

    // Initialize DP table
    for (let i = 0; i <= n; i++) {
      this.dp[i] = new Array(W + 1).fill(0);
    }

    this.steps.push({
      type: "init",
      title: "Initialize DP Table (Bounded Knapsack)",
      description: `Create a ${n + 1} × ${W + 1
        } table for Bounded Knapsack. Each item i can be selected up to q_i times. Quantities: [${this.quantities.join(
          ", "
        )}].`,
      dpSnapshot: this.cloneDP(),
      currentCell: null,
      comparingCells: [],
    });

    // Fill the DP table with bounded logic
    for (let i = 1; i <= n; i++) {
      const itemIndex = i - 1;
      const itemNum = i;
      const wi = this.weights[itemIndex];
      const vi = this.values[itemIndex];
      const qi = this.quantities[itemIndex];

      // Skip excluded items
      if (this.excluded.has(itemNum)) {
        for (let w = 0; w <= W; w++) {
          this.dp[i][w] = this.dp[i - 1][w];
        }
        continue;
      }

      // Skip required items
      if (this.required.has(itemNum)) {
        for (let w = 0; w <= W; w++) {
          this.dp[i][w] = this.dp[i - 1][w];
        }
        continue;
      }

      for (let w = 0; w <= W; w++) {
        if (w === 0) {
          this.dp[i][w] = 0;
          continue;
        }

        // Try taking 0, 1, 2, ..., qi copies of item i
        let bestValue = this.dp[i - 1][w]; // 0 copies (skip)
        let bestK = 0;

        for (let k = 1; k <= qi && k * wi <= w; k++) {
          const takeValue = k * vi + this.dp[i - 1][w - k * wi];
          if (takeValue > bestValue) {
            bestValue = takeValue;
            bestK = k;
          }
        }

        this.dp[i][w] = bestValue;

        // Add step for significant cells
        if (w === W || (w % Math.max(1, Math.floor(W / 5)) === 0 && w > 0)) {
          this.steps.push({
            type: "fill",
            title: `Item ${i} at Capacity ${w}`,
            description: `Item ${i} (w=${wi}, v=${vi}, max qty=${qi}): Testing k=0 to ${Math.min(
              qi,
              Math.floor(w / wi)
            )} copies. Best: ${bestK} copies giving value ${bestValue}.`,
            dpSnapshot: this.cloneDP(),
            currentCell: { row: i, col: w },
            comparingCells:
              bestK > 0
                ? [{ row: i - 1, col: w - bestK * wi, label: `k=${bestK}` }]
                : [{ row: i - 1, col: w, label: "Skip" }],
            calculation: {
              item: i,
              weight: wi,
              value: vi,
              quantity: qi,
              capacity: w,
              bestK: bestK,
              result: bestValue,
              chosen: bestK > 0 ? `take ${bestK}` : "skip",
            },
          });
        }
      }
    }

    this.maxValue = this.dp[n][W] + requiredValue;

    this.steps.push({
      type: "optimal",
      title: "Optimal Value Found",
      description: `Bounded Knapsack complete! Maximum value: ${this.maxValue}.`,
      dpSnapshot: this.cloneDP(),
      currentCell: { row: n, col: W },
      comparingCells: [],
    });

    // Backtrack for bounded
    this.backtrackBounded(requiredItems);

    return {
      maxValue: this.maxValue,
      selectedItems: this.selectedItems,
      selectedCounts: this.selectedCounts,
      totalWeight: this.totalWeight,
      dp: this.dp,
      steps: this.steps,
    };
  }

  backtrackBounded(requiredItems = []) {
    let w = this.capacity;
    let i = this.n;
    const backtrackCells = [];

    // Add required items
    for (const itemNum of requiredItems) {
      const idx = itemNum - 1;
      this.selectedItems.push(itemNum);
      this.selectedCounts[itemNum] = 1;
      this.totalWeight += this.weights[idx];
      w -= this.weights[idx];
    }

    this.steps.push({
      type: "backtrack_start",
      title: "Begin Backtracking (Bounded)",
      description: `Finding which items and how many copies were selected.`,
      dpSnapshot: this.cloneDP(),
      currentCell: { row: i, col: w },
      comparingCells: [],
      backtrackCells: [],
    });

    while (i > 0 && w >= 0) {
      const itemNum = i;
      const itemIndex = i - 1;
      const wi = this.weights[itemIndex];
      const vi = this.values[itemIndex];
      const qi = this.quantities[itemIndex];

      if (this.excluded.has(itemNum) || this.required.has(itemNum)) {
        i--;
        continue;
      }

      // Find how many copies of item i were taken
      let copiesTaken = 0;
      for (let k = qi; k >= 1; k--) {
        if (k * wi <= w && this.dp[i][w] === k * vi + this.dp[i - 1][w - k * wi]) {
          copiesTaken = k;
          break;
        }
      }

      if (copiesTaken > 0) {
        this.selectedItems.push(itemNum);
        this.selectedCounts[itemNum] = copiesTaken;
        this.totalWeight += copiesTaken * wi;
        backtrackCells.push({ row: i, col: w });

        this.steps.push({
          type: "backtrack",
          title: `Backtrack: Item ${i}`,
          description: `Item ${i}: Selected ${copiesTaken} copies (weight: ${copiesTaken * wi
            }, value: ${copiesTaken * vi}).`,
          dpSnapshot: this.cloneDP(),
          currentCell: { row: i, col: w },
          comparingCells: [],
          backtrackCells: [...backtrackCells],
          itemSelected: true,
          selectedItem: i,
          copiesTaken: copiesTaken,
        });

        w -= copiesTaken * wi;
      }

      i--;
    }

    // Sort selected items
    this.selectedItems.sort((a, b) => a - b);

    this.steps.push({
      type: "solution",
      title: "Solution Found!",
      description: `Selected items with counts: ${Object.entries(this.selectedCounts)
        .map(([item, count]) => `Item ${item} ×${count}`)
        .join(", ")}. Total weight: ${this.totalWeight}/${this.capacity}. Maximum value: ${this.maxValue
        }.`,
      dpSnapshot: this.cloneDP(),
      currentCell: null,
      comparingCells: [],
      backtrackCells: backtrackCells,
      solution: {
        items: this.selectedItems,
        counts: this.selectedCounts,
        totalWeight: this.totalWeight,
        maxValue: this.maxValue,
      },
    });
  }
}

// ============================================================================
// UNBOUNDED KNAPSACK SOLVER
// ============================================================================
class UnboundedKnapsackSolver extends KnapsackSolver {
  constructor(weights, values, capacity, options = {}) {
    super(weights, values, capacity, options);
    this.type = "unbounded";
    // For unbounded, quantities are effectively infinite
    this.quantities = weights.map(() => Infinity);

    // But we can still have max qty constraints
    if (this.constraints.maxQty) {
      for (const [itemNum, maxQty] of Object.entries(this.constraints.maxQty)) {
        const idx = parseInt(itemNum) - 1;
        if (idx >= 0 && idx < this.n) {
          this.quantities[idx] = maxQty;
        }
      }
    }
  }

  solve() {
    const n = this.n;
    const W = this.capacity;

    // Handle required items
    const { usedCapacity, requiredValue, requiredItems } =
      this.preprocessRequired();

    if (usedCapacity > W) {
      this.steps.push({
        type: "error",
        title: "Infeasible Problem",
        description: `Required items exceed capacity!`,
        dpSnapshot: [],
        currentCell: null,
        comparingCells: [],
      });
      return {
        maxValue: 0,
        selectedItems: [],
        totalWeight: 0,
        dp: [],
        steps: this.steps,
        error: "Required items exceed capacity",
      };
    }

    // For unbounded, use 1D DP
    const dp = new Array(W + 1).fill(0);
    const itemUsed = new Array(W + 1).fill(-1); // Track which item was used
    const countUsed = new Array(W + 1).fill(0); // Track how many times each item used at each capacity

    this.steps.push({
      type: "init",
      title: "Initialize DP Array (Unbounded Knapsack)",
      description: `Create a 1D array of size ${W + 1
        } for Unbounded Knapsack. Each item can be selected unlimited times (unless constrained).`,
      dpSnapshot: [dp.slice()],
      currentCell: null,
      comparingCells: [],
    });

    // Fill DP array
    for (let w = 1; w <= W; w++) {
      for (let i = 0; i < n; i++) {
        const itemNum = i + 1;
        const wi = this.weights[i];
        const vi = this.values[i];

        // Skip excluded items
        if (this.excluded.has(itemNum)) continue;
        // Skip required items (handled separately)
        if (this.required.has(itemNum)) continue;

        if (wi <= w) {
          const newValue = vi + dp[w - wi];
          if (newValue > dp[w]) {
            dp[w] = newValue;
            itemUsed[w] = i;
          }
        }
      }

      // Add step for significant capacities
      if (w === W || w % Math.max(1, Math.floor(W / 10)) === 0) {
        this.steps.push({
          type: "fill",
          title: `Capacity ${w}`,
          description: `Best value for capacity ${w}: ${dp[w]}${itemUsed[w] >= 0
              ? ` (using Item ${itemUsed[w] + 1})`
              : " (no item fits)"
            }.`,
          dpSnapshot: [dp.slice()],
          currentCell: { row: 0, col: w },
          comparingCells: [],
          calculation: {
            capacity: w,
            result: dp[w],
            itemUsed: itemUsed[w] >= 0 ? itemUsed[w] + 1 : null,
          },
        });
      }
    }

    this.dp = [dp]; // Store as 2D for compatibility
    this.maxValue = dp[W] + requiredValue;

    this.steps.push({
      type: "optimal",
      title: "Optimal Value Found",
      description: `Unbounded Knapsack complete! Maximum value: ${this.maxValue}.`,
      dpSnapshot: [dp.slice()],
      currentCell: { row: 0, col: W },
      comparingCells: [],
    });

    // Backtrack for unbounded
    this.backtrackUnbounded(dp, itemUsed, requiredItems);

    return {
      maxValue: this.maxValue,
      selectedItems: this.selectedItems,
      selectedCounts: this.selectedCounts,
      totalWeight: this.totalWeight,
      dp: [dp],
      steps: this.steps,
    };
  }

  backtrackUnbounded(dp, itemUsed, requiredItems = []) {
    let w = this.capacity;
    const backtrackCells = [];

    // Add required items
    for (const itemNum of requiredItems) {
      const idx = itemNum - 1;
      if (!this.selectedCounts[itemNum]) {
        this.selectedItems.push(itemNum);
        this.selectedCounts[itemNum] = 0;
      }
      this.selectedCounts[itemNum]++;
      this.totalWeight += this.weights[idx];
      w -= this.weights[idx];
    }

    this.steps.push({
      type: "backtrack_start",
      title: "Begin Backtracking (Unbounded)",
      description: `Finding which items were selected and their counts.`,
      dpSnapshot: [dp.slice()],
      currentCell: { row: 0, col: w },
      comparingCells: [],
      backtrackCells: [],
    });

    // Backtrack through the DP array
    while (w > 0 && itemUsed[w] >= 0) {
      const itemIndex = itemUsed[w];
      const itemNum = itemIndex + 1;
      const wi = this.weights[itemIndex];

      backtrackCells.push({ row: 0, col: w });

      if (!this.selectedCounts[itemNum]) {
        this.selectedItems.push(itemNum);
        this.selectedCounts[itemNum] = 0;
      }
      this.selectedCounts[itemNum]++;
      this.totalWeight += wi;

      this.steps.push({
        type: "backtrack",
        title: `Select Item ${itemNum}`,
        description: `At capacity ${w}: Selected Item ${itemNum} (weight=${wi}). Remaining capacity: ${w - wi
          }.`,
        dpSnapshot: [dp.slice()],
        currentCell: { row: 0, col: w },
        comparingCells: [],
        backtrackCells: [...backtrackCells],
        itemSelected: true,
        selectedItem: itemNum,
      });

      w -= wi;
    }

    // Sort selected items
    this.selectedItems.sort((a, b) => a - b);

    this.steps.push({
      type: "solution",
      title: "Solution Found!",
      description: `Selected items with counts: ${Object.entries(this.selectedCounts)
        .map(([item, count]) => `Item ${item} ×${count}`)
        .join(", ")}. Total weight: ${this.totalWeight}/${this.capacity}. Maximum value: ${this.maxValue
        }.`,
      dpSnapshot: [dp.slice()],
      currentCell: null,
      comparingCells: [],
      backtrackCells: backtrackCells,
      solution: {
        items: this.selectedItems,
        counts: this.selectedCounts,
        totalWeight: this.totalWeight,
        maxValue: this.maxValue,
      },
    });
  }
}

// Export for browser
if (typeof window !== "undefined") {
  window.KnapsackSolver = KnapsackSolver;
  window.BoundedKnapsackSolver = BoundedKnapsackSolver;
  window.UnboundedKnapsackSolver = UnboundedKnapsackSolver;
}
