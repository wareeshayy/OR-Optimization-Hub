// ============================================
// HUNGARIAN ALGORITHM (KUHN-MUNKRES)
// ============================================

/**
 * Main Hungarian Algorithm Implementation
 * Solves the Assignment Problem optimally
 */
function hungarianAlgorithm(costMatrix, isMaximization = false) {
  const n = costMatrix.length;
  const steps = [];

  // Step 0: Handle maximization by converting to minimization
  let workingMatrix = deepCopy(costMatrix);
  let maxValue = 0;

  if (isMaximization) {
    maxValue = Math.max(...costMatrix.flat().filter((v) => !isInfinity(v)));
    workingMatrix = convertToMinimization(costMatrix);

    steps.push({
      type: "intro",
      title: "Problem Conversion",
      description: `<strong>Maximization Problem Detected</strong><br><br>
        The Hungarian Method works with minimization problems. To solve maximization:<br>
        1. Find the maximum value in the matrix: <strong>${maxValue}</strong><br>
        2. Subtract each element from this maximum<br>
        3. Solve the resulting minimization problem<br>
        4. The optimal assignment will be the same`,
      matrix: deepCopy(workingMatrix),
      originalMatrix: deepCopy(costMatrix),
      highlight: { type: "conversion" },
    });
  }

  // Store original working matrix for reference
  const originalWorkingMatrix = deepCopy(workingMatrix);

  steps.push({
    type: "intro",
    title: "Initial Cost Matrix",
    description: `<strong>Hungarian Method (Kuhn-Munkres Algorithm)</strong><br><br>
      This algorithm finds the optimal assignment in a cost matrix where:<br>
      • Each worker is assigned to exactly one task<br>
      • Each task is assigned to exactly one worker<br>
      • Total cost is minimized (or profit maximized)<br><br>
      Matrix size: <strong>${n} × ${n}</strong>`,
    matrix: deepCopy(workingMatrix),
    highlight: { type: "initial" },
  });

  // Step 1: Row Reduction
  const rowReductionResult = performRowReduction(workingMatrix, steps);
  workingMatrix = rowReductionResult.matrix;

  // Step 2: Column Reduction
  const colReductionResult = performColumnReduction(workingMatrix, steps);
  workingMatrix = colReductionResult.matrix;

  // Step 3: Cover zeros and optimize
  let iteration = 0;
  const maxIterations = n * n; // Safety limit

  while (iteration < maxIterations) {
    iteration++;

    // Step 3a: Find minimum number of lines to cover all zeros
    const coverResult = findMinimumCover(workingMatrix, steps, iteration);

    // Step 3b: Check if we have enough lines
    if (coverResult.lineCount >= n) {
      // We have optimal assignment
      steps.push({
        type: "covering",
        title: `Iteration ${iteration}: Optimal Condition Met`,
        description: `<strong>Number of covering lines: ${coverResult.lineCount}</strong><br><br>
          Since the number of lines (${coverResult.lineCount}) equals the matrix size (${n}),<br>
          an optimal assignment exists! Proceeding to find the assignment.`,
        matrix: deepCopy(workingMatrix),
        coveredRows: coverResult.coveredRows,
        coveredCols: coverResult.coveredCols,
        lineCount: coverResult.lineCount,
        highlight: { type: "optimal-condition" },
      });
      break;
    }

    // Step 3c: Optimize the matrix
    const optimizeResult = optimizeMatrix(
      workingMatrix,
      coverResult,
      steps,
      iteration
    );
    workingMatrix = optimizeResult.matrix;
  }

  // Step 4: Find optimal assignment
  const assignment = findOptimalAssignment(workingMatrix, costMatrix, steps);

  // Calculate total cost from original matrix
  const totalCost = calculateTotalCost(costMatrix, assignment);

  // Final step
  steps.push({
    type: "final",
    title: "Optimal Solution Found",
    description: `<strong>Hungarian Method Complete!</strong><br><br>
      ${
        isMaximization ? "Maximum Profit" : "Minimum Cost"
      }: <strong>${formatNumber(totalCost)}</strong><br>
      Total iterations required: <strong>${iteration}</strong>`,
    matrix: deepCopy(workingMatrix),
    originalMatrix: deepCopy(costMatrix),
    assignment: assignment,
    totalCost: totalCost,
    isMaximization: isMaximization,
    highlight: { type: "final", assignment },
  });

  return {
    assignment,
    totalCost,
    steps,
    iterations: iteration,
    isMaximization,
  };
}

/**
 * Step 1: Row Reduction
 * Subtract minimum of each row from all elements in that row
 */
function performRowReduction(matrix, steps) {
  const n = matrix.length;
  const newMatrix = deepCopy(matrix);
  const rowMins = [];

  for (let i = 0; i < n; i++) {
    const minVal = getRowMin(matrix, i);
    rowMins.push(minVal);

    for (let j = 0; j < n; j++) {
      if (!isInfinity(newMatrix[i][j])) {
        newMatrix[i][j] -= minVal;
      }
    }
  }

  // Build description
  let description = `<strong>Row Reduction (Row Minimum Subtraction)</strong><br><br>
    For each row, find the minimum value and subtract it from all elements in that row.<br>
    This creates at least one zero in each row.<br><br>
    <strong>Row minimums:</strong><br>`;

  for (let i = 0; i < n; i++) {
    description += `• Row ${i + 1} (Worker ${i + 1}): minimum = <strong>${
      rowMins[i]
    }</strong><br>`;
  }

  steps.push({
    type: "row-reduction",
    title: "Step 1: Row Reduction",
    description: description,
    matrix: deepCopy(newMatrix),
    previousMatrix: deepCopy(matrix),
    rowMins: rowMins,
    highlight: { type: "row-reduction", rowMins },
  });

  return { matrix: newMatrix, rowMins };
}

/**
 * Step 2: Column Reduction
 * Subtract minimum of each column from all elements in that column
 */
function performColumnReduction(matrix, steps) {
  const n = matrix.length;
  const newMatrix = deepCopy(matrix);
  const colMins = [];

  for (let j = 0; j < n; j++) {
    const minVal = getColMin(matrix, j);
    colMins.push(minVal);

    for (let i = 0; i < n; i++) {
      if (!isInfinity(newMatrix[i][j])) {
        newMatrix[i][j] -= minVal;
      }
    }
  }

  // Build description
  let description = `<strong>Column Reduction (Column Minimum Subtraction)</strong><br><br>
    For each column, find the minimum value and subtract it from all elements in that column.<br>
    This creates at least one zero in each column.<br><br>
    <strong>Column minimums:</strong><br>`;

  for (let j = 0; j < n; j++) {
    description += `• Column ${j + 1} (Task ${j + 1}): minimum = <strong>${
      colMins[j]
    }</strong><br>`;
  }

  // Count zeros
  const zeroCount = countZeros(newMatrix);
  description += `<br><strong>Total zeros in matrix: ${zeroCount}</strong>`;

  steps.push({
    type: "col-reduction",
    title: "Step 2: Column Reduction",
    description: description,
    matrix: deepCopy(newMatrix),
    previousMatrix: deepCopy(matrix),
    colMins: colMins,
    highlight: { type: "col-reduction", colMins },
  });

  return { matrix: newMatrix, colMins };
}

/**
 * Step 3: Find minimum number of lines to cover all zeros
 * Uses an improved algorithm for finding minimum vertex cover
 */
function findMinimumCover(matrix, steps, iteration) {
  const n = matrix.length;

  // Use the assignment-based covering algorithm
  const { coveredRows, coveredCols, assignments } =
    findCoverUsingAssignment(matrix);

  const lineCount =
    coveredRows.filter((v) => v).length + coveredCols.filter((v) => v).length;

  // Build description
  let description = `<strong>Cover All Zeros with Minimum Lines</strong><br><br>
    Draw the minimum number of horizontal and vertical lines to cover all zeros.<br><br>`;

  const rowLines = coveredRows
    .map((v, i) => (v ? `Row ${i + 1}` : null))
    .filter((v) => v);
  const colLines = coveredCols
    .map((v, i) => (v ? `Col ${i + 1}` : null))
    .filter((v) => v);

  description += `<strong>Horizontal lines (rows):</strong> ${
    rowLines.length > 0 ? rowLines.join(", ") : "None"
  }<br>`;
  description += `<strong>Vertical lines (columns):</strong> ${
    colLines.length > 0 ? colLines.join(", ") : "None"
  }<br><br>`;
  description += `<strong>Total lines: ${lineCount}</strong><br>`;
  description += `<strong>Matrix size: ${n}</strong><br><br>`;

  if (lineCount < n) {
    description += `Since ${lineCount} < ${n}, the current solution is NOT optimal.<br>
      We need to modify the matrix to create more zeros.`;
  } else {
    description += `Since ${lineCount} ≥ ${n}, an optimal assignment exists!`;
  }

  steps.push({
    type: "covering",
    title: `Iteration ${iteration}: Covering Zeros`,
    description: description,
    matrix: deepCopy(matrix),
    coveredRows: [...coveredRows],
    coveredCols: [...coveredCols],
    lineCount: lineCount,
    highlight: { type: "covering", coveredRows, coveredCols },
  });

  return { coveredRows, coveredCols, lineCount };
}

/**
 * Find cover using assignment-based approach
 * This is more reliable than simple greedy approaches
 */
function findCoverUsingAssignment(matrix) {
  const n = matrix.length;

  // Try to find a maximum matching among zeros
  const rowAssignment = Array(n).fill(-1);
  const colAssignment = Array(n).fill(-1);

  // Greedy initial assignment
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (
        matrix[i][j] === 0 &&
        rowAssignment[i] === -1 &&
        colAssignment[j] === -1
      ) {
        rowAssignment[i] = j;
        colAssignment[j] = i;
      }
    }
  }

  // Improve assignment using augmenting paths
  for (let i = 0; i < n; i++) {
    if (rowAssignment[i] === -1) {
      // Try to find augmenting path
      const visited = Array(n).fill(false);
      augmentPath(matrix, i, rowAssignment, colAssignment, visited);
    }
  }

  // Now find minimum cover
  // Mark unassigned rows
  const markedRows = Array(n).fill(false);
  const markedCols = Array(n).fill(false);

  for (let i = 0; i < n; i++) {
    if (rowAssignment[i] === -1) {
      markedRows[i] = true;
    }
  }

  // Iteratively mark columns and rows
  let changed = true;
  while (changed) {
    changed = false;

    // Mark columns that have zeros in marked rows
    for (let i = 0; i < n; i++) {
      if (markedRows[i]) {
        for (let j = 0; j < n; j++) {
          if (matrix[i][j] === 0 && !markedCols[j]) {
            markedCols[j] = true;
            changed = true;
          }
        }
      }
    }

    // Mark rows that have assignments in marked columns
    for (let j = 0; j < n; j++) {
      if (markedCols[j] && colAssignment[j] !== -1) {
        const row = colAssignment[j];
        if (!markedRows[row]) {
          markedRows[row] = true;
          changed = true;
        }
      }
    }
  }

  // Cover = unmarked rows + marked columns
  const coveredRows = markedRows.map((v) => !v);
  const coveredCols = [...markedCols];

  // Collect assignments
  const assignments = [];
  for (let i = 0; i < n; i++) {
    if (rowAssignment[i] !== -1) {
      assignments.push({ row: i, col: rowAssignment[i] });
    }
  }

  return { coveredRows, coveredCols, assignments };
}

/**
 * Augmenting path for maximum matching
 */
function augmentPath(matrix, row, rowAssignment, colAssignment, visited) {
  const n = matrix.length;

  for (let j = 0; j < n; j++) {
    if (matrix[row][j] === 0 && !visited[j]) {
      visited[j] = true;

      if (
        colAssignment[j] === -1 ||
        augmentPath(
          matrix,
          colAssignment[j],
          rowAssignment,
          colAssignment,
          visited
        )
      ) {
        rowAssignment[row] = j;
        colAssignment[j] = row;
        return true;
      }
    }
  }

  return false;
}

/**
 * Step 4: Optimize matrix when cover count < n
 * Find minimum uncovered value, subtract from uncovered, add to doubly covered
 */
function optimizeMatrix(matrix, coverResult, steps, iteration) {
  const n = matrix.length;
  const { coveredRows, coveredCols } = coverResult;
  const newMatrix = deepCopy(matrix);

  // Find minimum uncovered value
  let minUncovered = Infinity;
  let minCell = null;

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (!coveredRows[i] && !coveredCols[j] && !isInfinity(matrix[i][j])) {
        if (matrix[i][j] < minUncovered) {
          minUncovered = matrix[i][j];
          minCell = { row: i, col: j };
        }
      }
    }
  }

  if (minUncovered === Infinity || minUncovered === 0) {
    // No uncovered non-zero elements, shouldn't happen in valid input
    return { matrix: newMatrix };
  }

  // Apply the optimization
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (isInfinity(newMatrix[i][j])) continue;

      if (!coveredRows[i] && !coveredCols[j]) {
        // Uncovered: subtract minimum
        newMatrix[i][j] -= minUncovered;
      } else if (coveredRows[i] && coveredCols[j]) {
        // Doubly covered: add minimum
        newMatrix[i][j] += minUncovered;
      }
      // Singly covered: no change
    }
  }

  // Build description
  let description = `<strong>Matrix Optimization</strong><br><br>
    Since the number of covering lines (${
      coverResult.lineCount
    }) is less than ${n},<br>
    we need to modify the matrix to create more zeros.<br><br>
    <strong>Steps:</strong><br>
    1. Find the minimum uncovered value: <strong>${minUncovered}</strong> at cell (${
    minCell.row + 1
  }, ${minCell.col + 1})<br>
    2. Subtract ${minUncovered} from all uncovered elements<br>
    3. Add ${minUncovered} to all elements covered by both lines<br>
    4. Elements covered by one line remain unchanged<br><br>
    This creates new zeros while preserving the optimality condition.`;

  steps.push({
    type: "optimization",
    title: `Iteration ${iteration}: Matrix Optimization`,
    description: description,
    matrix: deepCopy(newMatrix),
    previousMatrix: deepCopy(matrix),
    coveredRows: [...coveredRows],
    coveredCols: [...coveredCols],
    minUncovered: minUncovered,
    minCell: minCell,
    highlight: { type: "optimization", minCell, minUncovered },
  });

  return { matrix: newMatrix, minUncovered };
}

/**
 * Step 5: Find optimal assignment
 * Assign workers to tasks using zeros in the reduced matrix
 */
function findOptimalAssignment(reducedMatrix, originalMatrix, steps) {
  const n = reducedMatrix.length;

  // Use Hungarian assignment algorithm
  const assignment = [];
  const assignedRows = Array(n).fill(false);
  const assignedCols = Array(n).fill(false);

  // Strategy: Assign rows with single zeros first, then use backtracking
  let changed = true;
  while (changed) {
    changed = false;

    // Find rows with only one unassigned zero
    for (let i = 0; i < n; i++) {
      if (assignedRows[i]) continue;

      let zeroCount = 0;
      let zeroCol = -1;

      for (let j = 0; j < n; j++) {
        if (!assignedCols[j] && reducedMatrix[i][j] === 0) {
          zeroCount++;
          zeroCol = j;
        }
      }

      if (zeroCount === 1) {
        assignment.push({ row: i, col: zeroCol });
        assignedRows[i] = true;
        assignedCols[zeroCol] = true;
        changed = true;
      }
    }

    // Find columns with only one unassigned zero
    for (let j = 0; j < n; j++) {
      if (assignedCols[j]) continue;

      let zeroCount = 0;
      let zeroRow = -1;

      for (let i = 0; i < n; i++) {
        if (!assignedRows[i] && reducedMatrix[i][j] === 0) {
          zeroCount++;
          zeroRow = i;
        }
      }

      if (zeroCount === 1) {
        assignment.push({ row: zeroRow, col: j });
        assignedRows[zeroRow] = true;
        assignedCols[j] = true;
        changed = true;
      }
    }
  }

  // If not all assigned, use backtracking for remaining
  if (assignment.length < n) {
    const remaining = backtrackAssignment(
      reducedMatrix,
      assignedRows,
      assignedCols,
      assignment
    );
    if (remaining) {
      assignment.push(...remaining);
    }
  }

  // Sort by row for consistent display
  assignment.sort((a, b) => a.row - b.row);

  // Build assignment description
  let description = `<strong>Finding Optimal Assignment</strong><br><br>
    Assign each worker to a task by selecting zeros in the reduced matrix<br>
    such that each row and column has exactly one assignment.<br><br>
    <strong>Assignments:</strong><br>`;

  for (const { row, col } of assignment) {
    const cost = originalMatrix[row][col];
    description += `• Worker ${row + 1} → Task ${col + 1} (Cost: ${formatNumber(
      cost
    )})<br>`;
  }

  const totalCost = calculateTotalCost(originalMatrix, assignment);
  description += `<br><strong>Total Cost: ${formatNumber(totalCost)}</strong>`;

  steps.push({
    type: "assignment",
    title: "Step 5: Optimal Assignment",
    description: description,
    matrix: deepCopy(reducedMatrix),
    originalMatrix: deepCopy(originalMatrix),
    assignment: assignment,
    highlight: { type: "assignment", assignment },
  });

  return assignment;
}

/**
 * Backtracking for remaining assignments
 */
function backtrackAssignment(
  matrix,
  assignedRows,
  assignedCols,
  currentAssignment
) {
  const n = matrix.length;

  // Find first unassigned row
  let row = -1;
  for (let i = 0; i < n; i++) {
    if (!assignedRows[i]) {
      row = i;
      break;
    }
  }

  if (row === -1) {
    // All assigned
    return [];
  }

  // Try each unassigned column with zero
  for (let col = 0; col < n; col++) {
    if (!assignedCols[col] && matrix[row][col] === 0) {
      assignedRows[row] = true;
      assignedCols[col] = true;

      const remaining = backtrackAssignment(
        matrix,
        assignedRows,
        assignedCols,
        currentAssignment
      );

      if (remaining !== null) {
        return [{ row, col }, ...remaining];
      }

      assignedRows[row] = false;
      assignedCols[col] = false;
    }
  }

  return null;
}

/**
 * Solve assignment problem with full validation
 */
function solveAssignmentProblem(costMatrix, isMaximization = false) {
  // Validate input
  const errors = validateMatrix(costMatrix);
  if (errors.length > 0) {
    return { error: errors.join("\n"), steps: [] };
  }

  // Make square if needed
  const squareResult = makeSquare(costMatrix, isMaximization);
  const workingMatrix = squareResult.matrix;

  const steps = [];

  // Add balancing step if needed
  if (squareResult.wasModified) {
    let balanceDesc = `<strong>Unbalanced Problem Detected</strong><br><br>
      Original matrix size: ${costMatrix.length} × ${costMatrix[0].length}<br>`;

    if (squareResult.dummyRows.length > 0) {
      balanceDesc += `Added ${squareResult.dummyRows.length} dummy worker(s) with zero costs.<br>`;
      balanceDesc += `Dummy workers: ${squareResult.dummyRows
        .map((r) => `W${r + 1}`)
        .join(", ")}<br>`;
    }

    if (squareResult.dummyCols.length > 0) {
      balanceDesc += `Added ${squareResult.dummyCols.length} dummy task(s) with zero costs.<br>`;
      balanceDesc += `Dummy tasks: ${squareResult.dummyCols
        .map((c) => `T${c + 1}`)
        .join(", ")}<br>`;
    }

    balanceDesc += `<br>New matrix size: ${workingMatrix.length} × ${workingMatrix[0].length}`;

    steps.push({
      type: "balancing",
      title: "Problem Balancing",
      description: balanceDesc,
      matrix: deepCopy(workingMatrix),
      originalMatrix: deepCopy(costMatrix),
      dummyRows: squareResult.dummyRows,
      dummyCols: squareResult.dummyCols,
      highlight: {
        type: "balancing",
        dummyRows: squareResult.dummyRows,
        dummyCols: squareResult.dummyCols,
      },
    });
  }

  // Run Hungarian algorithm
  const result = hungarianAlgorithm(workingMatrix, isMaximization);

  // Combine steps
  steps.push(...result.steps);

  // Filter out dummy assignments for display
  const filteredAssignment = result.assignment.filter(({ row, col }) => {
    return (
      !squareResult.dummyRows.includes(row) &&
      !squareResult.dummyCols.includes(col)
    );
  });

  // Calculate actual cost (from original matrix, not working matrix)
  let actualCost = 0;
  for (const { row, col } of filteredAssignment) {
    if (row < costMatrix.length && col < costMatrix[0].length) {
      actualCost += costMatrix[row][col];
    }
  }

  return {
    assignment: filteredAssignment,
    fullAssignment: result.assignment,
    totalCost: actualCost,
    steps: steps,
    iterations: result.iterations,
    isMaximization: isMaximization,
    wasBalanced: squareResult.wasModified,
    dummyRows: squareResult.dummyRows,
    dummyCols: squareResult.dummyCols,
  };
}
