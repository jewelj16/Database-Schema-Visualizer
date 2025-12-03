document.addEventListener('DOMContentLoaded', function() {
    const schemaInput = document.getElementById('schemaInput');
    const parseBtn = document.getElementById('parseBtn');
    const clearBtn = document.getElementById('clearBtn');
    const exportHtmlBtn = document.getElementById('exportHtmlBtn');
    const outputContent = document.getElementById('outputContent');
    const inputMessage = document.getElementById('inputMessage');
    const databaseInfo = document.getElementById('databaseInfo');
    const relationshipDiagram = document.getElementById('relationshipDiagram');
    
    let currentSchema = null;
    let relationships = [];
    
    parseBtn.addEventListener('click', function() {
        try {
            const schemaJson = schemaInput.value.trim();
            if (!schemaJson) {
                showMessage('Please enter a valid JSON schema', 'error');
                return;
            }
            
            currentSchema = JSON.parse(schemaJson);
            generateRelationshipDiagram(currentSchema);
            showMessage('Relationship diagram generated successfully!', 'success');
            
            exportHtmlBtn.disabled = false;
        } catch (error) {
            showMessage('Error parsing JSON: ' + error.message, 'error');
        }
    });
    
    clearBtn.addEventListener('click', function() {
        schemaInput.value = '';
        relationshipDiagram.innerHTML = '<div style="text-align: center; padding-top: 200px; color: #666; font-size: 18px;">Your database relationship diagram will appear here after you generate it.</div>';
        databaseInfo.textContent = '';
        inputMessage.classList.add('hidden');
        
        exportHtmlBtn.disabled = true;
    });
    
    exportHtmlBtn.addEventListener('click', function() {
        if (!currentSchema) return;
        
        const htmlContent = generateHtmlExport(currentSchema);
        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${currentSchema.database || 'database'}_data_dictionary.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });
    
    function generateRelationshipDiagram(schema) {
        databaseInfo.textContent = `Database: ${schema.database || 'Unnamed Database'}`;
        
        relationshipDiagram.innerHTML = '';
        relationships = [];
        
        const containerWidth = relationshipDiagram.offsetWidth;
        const containerHeight = relationshipDiagram.offsetHeight;
        const centerX = containerWidth / 2;
        const centerY = containerHeight / 2;
        const radius = Math.min(centerX, centerY) * 0.7;
        
        schema.tables.forEach((table, index) => {
            const angle = (index / schema.tables.length) * 2 * Math.PI;
            const x = centerX + radius * Math.cos(angle) - 125;
            const y = centerY + radius * Math.sin(angle) - 50;
            
            const tableBox = document.createElement('div');
            tableBox.className = 'table-box';
            tableBox.id = `table-${table.name}`;
            tableBox.style.left = `${x}px`;
            tableBox.style.top = `${y}px`;
            tableBox.dataset.tableName = table.name;
            
            let tableContent = `
                <div class="table-name">${table.name}</div>
                <ul class="column-list">
            `;
            
            table.columns.forEach(column => {
                let className = '';
                if (column.primaryKey) className = 'pk';
                else if (column.foreignKey) className = 'fk';
                
                tableContent += `<li class="${className}">${column.name} (${column.type})</li>`;
            });
            
            tableContent += `</ul>`;
            tableBox.innerHTML = tableContent;
            
            makeTableDraggable(tableBox);
            
            relationshipDiagram.appendChild(tableBox);
        });
        
        schema.tables.forEach(table => {
            table.columns.forEach(column => {
                if (column.foreignKey) {
                    const sourceTable = table.name;
                    const targetTable = column.foreignKey.table;
                    const sourceColumn = column.name;
                    const targetColumn = column.foreignKey.column;
                    
                    relationships.push({
                        source: sourceTable,
                        target: targetTable,
                        sourceColumn: sourceColumn,
                        targetColumn: targetColumn,
                        label: `${sourceTable}.${sourceColumn} → ${targetTable}.${targetColumn}`
                    });
                }
            });
        });
        
        drawAllRelationshipLines();
    }
    
    function makeTableDraggable(tableElement) {
        let isDragging = false;
        let startX, startY, initialX, initialY;
        
        tableElement.addEventListener('mousedown', startDrag);
        tableElement.addEventListener('touchstart', startDrag);
        
        function startDrag(e) {
            isDragging = true;
            tableElement.classList.add('dragging');
            
            initialX = parseInt(tableElement.style.left) || 0;
            initialY = parseInt(tableElement.style.top) || 0;
            
            if (e.type === 'mousedown') {
                startX = e.clientX;
                startY = e.clientY;
                document.addEventListener('mousemove', drag);
                document.addEventListener('mouseup', stopDrag);
            } else {
                startX = e.touches[0].clientX;
                startY = e.touches[0].clientY;
                document.addEventListener('touchmove', drag);
                document.addEventListener('touchend', stopDrag);
            }
            
            e.preventDefault();
        }
        
        function drag(e) {
            if (!isDragging) return;
            
            let currentX, currentY;
            
            if (e.type === 'mousemove') {
                currentX = e.clientX;
                currentY = e.clientY;
            } else {
                currentX = e.touches[0].clientX;
                currentY = e.touches[0].clientY;
            }
            
            const dx = currentX - startX;
            const dy = currentY - startY;
            
            const newX = initialX + dx;
            const newY = initialY + dy;
            
            tableElement.style.left = `${newX}px`;
            tableElement.style.top = `${newY}px`;
            
            updateAllRelationshipLines();
            
            e.preventDefault();
        }
        
        function stopDrag() {
            isDragging = false;
            tableElement.classList.remove('dragging');
            
            document.removeEventListener('mousemove', drag);
            document.removeEventListener('mouseup', stopDrag);
            document.removeEventListener('touchmove', drag);
            document.removeEventListener('touchend', stopDrag);
        }
    }
    
    function drawAllRelationshipLines() {
        const existingLines = relationshipDiagram.querySelectorAll('.relationship-line, .relationship-label');
        existingLines.forEach(el => el.remove());
        
        relationships.forEach(relationship => {
            const sourceTable = document.getElementById(`table-${relationship.source}`);
            const targetTable = document.getElementById(`table-${relationship.target}`);
            
            if (sourceTable && targetTable) {
                drawRelationshipLine(sourceTable, targetTable, relationshipDiagram, relationship.label);
            }
        });
    }
    
    function updateAllRelationshipLines() {
        const existingLines = relationshipDiagram.querySelectorAll('.relationship-line, .relationship-label');
        existingLines.forEach(el => el.remove());
        
        relationships.forEach(relationship => {
            const sourceTable = document.getElementById(`table-${relationship.source}`);
            const targetTable = document.getElementById(`table-${relationship.target}`);
            
            if (sourceTable && targetTable) {
                drawRelationshipLine(sourceTable, targetTable, relationshipDiagram, relationship.label);
            }
        });
    }
    
    function findBorderIntersection(tableRect, targetX, targetY) {
        const centerX = tableRect.left + tableRect.width / 2;
        const centerY = tableRect.top + tableRect.height / 2;
        
        const dx = targetX - centerX;
        const dy = targetY - centerY;
        
        const halfWidth = tableRect.width / 2;
        const halfHeight = tableRect.height / 2;
        
        let intersectX, intersectY;
        
        if (Math.abs(dx) * halfHeight > Math.abs(dy) * halfWidth) {
            intersectX = dx > 0 ? halfWidth : -halfWidth;
            intersectY = intersectX * dy / dx;
            
            if (Math.abs(intersectY) > halfHeight) {
                intersectY = dy > 0 ? halfHeight : -halfHeight;
                intersectX = intersectY * dx / dy;
            }
        } else {
            intersectY = dy > 0 ? halfHeight : -halfHeight;
            intersectX = intersectY * dx / dy;
            
            if (Math.abs(intersectX) > halfWidth) {
                intersectX = dx > 0 ? halfWidth : -halfWidth;
                intersectY = intersectX * dy / dx;
            }
        }
        
        return {
            x: centerX + intersectX,
            y: centerY + intersectY
        };
    }
    
    function drawRelationshipLine(sourceTable, targetTable, container, label) {
        const sourceRect = sourceTable.getBoundingClientRect();
        const targetRect = targetTable.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        
        const sourceIntersect = findBorderIntersection(sourceRect, targetRect.left + targetRect.width / 2, targetRect.top + targetRect.height / 2);
        const targetIntersect = findBorderIntersection(targetRect, sourceRect.left + sourceRect.width / 2, sourceRect.top + sourceRect.height / 2);
        
        const sourceX = sourceIntersect.x - containerRect.left;
        const sourceY = sourceIntersect.y - containerRect.top;
        const targetX = targetIntersect.x - containerRect.left;
        const targetY = targetIntersect.y - containerRect.top;
        
        const dx = targetX - sourceX;
        const dy = targetY - sourceY;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;
        
        const line = document.createElement('div');
        line.className = 'relationship-line';
        line.style.width = `${length}px`;
        line.style.left = `${sourceX}px`;
        line.style.top = `${sourceY}px`;
        line.style.transform = `rotate(${angle}deg)`;
        
        const labelElement = document.createElement('div');
        labelElement.className = 'relationship-label';
        labelElement.textContent = label;
        labelElement.style.left = `${sourceX + dx / 2 - 30}px`;
        labelElement.style.top = `${sourceY + dy / 2 - 10}px`;
        
        container.appendChild(line);
        container.appendChild(labelElement);
    }
    
    function generateHtmlExport(schema) {
        const tablePositions = {};
        schema.tables.forEach(table => {
            const tableElement = document.getElementById(`table-${table.name}`);
            if (tableElement) {
                tablePositions[table.name] = {
                    left: tableElement.style.left,
                    top: tableElement.style.top
                };
            }
        });
        
        let html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Data Dictionary - ${schema.database || 'Database'}</title>
            <style>
                body { 
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
                    margin: 0; 
                    padding: 0; 
                    color: #333; 
                    background-color: #f5f7fa;
                }
                .container {
                    max-width: 1200px;
                    margin: 0 auto;
                    padding: 20px;
                }
                header {
                    background-color: #2c3e50;
                    color: white;
                    padding: 20px 0;
                    text-align: center;
                    margin-bottom: 30px;
                    border-radius: 5px;
                }
                h1 { 
                    color: #2c3e50; 
                    margin-bottom: 10px;
                }
                h2 {
                    color: #2c3e50;
                    margin-bottom: 20px;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #ecf0f1;
                }
                .diagram-container { 
                    margin-top: 30px; 
                    border: 1px solid #ddd; 
                    border-radius: 5px; 
                    padding: 20px; 
                    background-color: #f8f9fa;
                    min-height: 600px; 
                    position: relative;
                }
                .relationship-diagram { 
                    position: relative; 
                    min-height: 500px; 
                    width: 100%; 
                    height: 100%; 
                }
                .table-box { 
                    background-color: white; 
                    border: 2px solid #3498db; 
                    border-radius: 5px; 
                    padding: 15px; 
                    width: 250px; 
                    position: absolute; 
                    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
                }
                .table-name { 
                    font-weight: bold; 
                    margin-bottom: 10px; 
                    color: #2c3e50; 
                    text-align: center; 
                    border-bottom: 1px solid #eee; 
                    padding-bottom: 8px; 
                }
                .column-list { 
                    list-style-type: none; 
                    padding: 0; 
                    font-size: 14px; 
                }
                .column-list li { 
                    padding: 5px 0; 
                    border-bottom: 1px dotted #eee; 
                }
                .pk { 
                    color: #e74c3c; 
                    font-weight: bold; 
                }
                .fk { 
                    color: #3498db; 
                    font-style: italic; 
                }
                .relationship-line { 
                    position: absolute; 
                    background-color: #34495e; 
                    height: 2px; 
                    transform-origin: 0 0; 
                }
                .relationship-line::after { 
                    content: ''; 
                    position: absolute; 
                    right: -8px; 
                    top: -4px; 
                    width: 0; 
                    height: 0; 
                    border-left: 8px solid #34495e; 
                    border-top: 4px solid transparent; 
                    border-bottom: 4px solid transparent; 
                }
                .relationship-label { 
                    position: absolute; 
                    background-color: white; 
                    padding: 2px 6px; 
                    border-radius: 3px; 
                    font-size: 12px; 
                    border: 1px solid #ddd; 
                }
                .legend { 
                    display: flex; 
                    justify-content: center; 
                    gap: 20px; 
                    margin-top: 15px; 
                    font-size: 14px; 
                }
                .legend-item { 
                    display: flex; 
                    align-items: center; 
                    gap: 5px; 
                }
                .legend-color { 
                    width: 15px; 
                    height: 15px; 
                    border-radius: 3px; 
                }
                .legend-pk { 
                    background-color: #e74c3c; 
                }
                .legend-fk { 
                    background-color: #3498db; 
                }
                
                /* Table Schema Styles */
                .schema-section {
                    margin-top: 40px;
                    padding-top: 20px;
                    border-top: 2px solid #ecf0f1;
                }
                
                .table-schema {
                    background-color: white;
                    border-radius: 8px;
                    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
                    margin-bottom: 25px;
                    overflow: hidden;
                }
                
                .table-header {
                    background-color: #2c3e50;
                    color: white;
                    padding: 15px 20px;
                }
                
                .table-title {
                    font-size: 1.3rem;
                    font-weight: 600;
                }
                
                .table-description {
                    font-style: italic;
                    margin-top: 5px;
                    opacity: 0.9;
                }
                
                .schema-table {
                    width: 100%;
                    border-collapse: collapse;
                }
                
                .schema-table th {
                    background-color: #ecf0f1;
                    padding: 12px 15px;
                    text-align: left;
                    font-weight: 600;
                    color: #34495e;
                    border-bottom: 1px solid #ddd;
                }
                
                .schema-table td {
                    padding: 12px 15px;
                    border-bottom: 1px solid #eee;
                }
                
                .schema-table tr:last-child td {
                    border-bottom: none;
                }
                
                .schema-table tr:hover {
                    background-color: #f9f9f9;
                }
                
                .column-name {
                    font-weight: 600;
                }
                
                .column-type {
                    font-family: monospace;
                    background-color: #f5f5f5;
                    padding: 2px 6px;
                    border-radius: 3px;
                    font-size: 0.9rem;
                }
                
                .column-constraint {
                    display: inline-block;
                    padding: 2px 8px;
                    border-radius: 12px;
                    font-size: 0.8rem;
                    font-weight: 600;
                    margin-right: 5px;
                }
                
                .constraint-pk {
                    background-color: #ffeaea;
                    color: #e74c3c;
                }
                
                .constraint-fk {
                    background-color: #e8f4fd;
                    color: #3498db;
                }
                
                .constraint-nn {
                    background-color: #f0f0f0;
                    color: #666;
                }
                
                .column-description {
                    color: #666;
                    font-size: 0.9rem;
                }
            </style>
        </head>
        <body>
            <header>
                <div class="container">
                    <h1 style="color: white; margin: 0;">Database Data Dictionary</h1>
                    <p style="margin: 5px 0 0; opacity: 0.9;">${schema.database || 'Database'} - Generated on ${new Date().toLocaleDateString()}</p>
                </div>
            </header>
            
            <div class="container">
                <h1>Database Relationship Diagram</h1>
                
                <div class="diagram-container">
                    <div class="relationship-diagram">
        `;
        
        schema.tables.forEach(table => {
            let positionStyle = '';
            if (tablePositions[table.name]) {
                positionStyle = `style="left: ${tablePositions[table.name].left}; top: ${tablePositions[table.name].top};"`;
            } else {
                const centerX = 500;
                const centerY = 300;
                const radius = 200;
                const index = schema.tables.findIndex(t => t.name === table.name);
                const angle = (index / schema.tables.length) * 2 * Math.PI;
                const x = centerX + radius * Math.cos(angle) - 125;
                const y = centerY + radius * Math.sin(angle) - 50;
                positionStyle = `style="left: ${x}px; top: ${y}px;"`;
            }
            
            html += `
            <div class="table-box" ${positionStyle}>
                <div class="table-name">${table.name}</div>
                <ul class="column-list">
            `;
            
            table.columns.forEach(column => {
                let className = '';
                if (column.primaryKey) className = 'pk';
                else if (column.foreignKey) className = 'fk';
                
                html += `<li class="${className}">${column.name} (${column.type})</li>`;
            });
            
            html += `
                </ul>
            </div>
            `;
        });
        
        relationships.forEach(relationship => {
            const sourceTable = document.getElementById(`table-${relationship.source}`);
            const targetTable = document.getElementById(`table-${relationship.target}`);
            
            if (sourceTable && targetTable) {
                const sourceRect = sourceTable.getBoundingClientRect();
                const targetRect = targetTable.getBoundingClientRect();
                const containerRect = relationshipDiagram.getBoundingClientRect();
                
                const sourceIntersect = findBorderIntersection(sourceRect, targetRect.left + targetRect.width / 2, targetRect.top + targetRect.height / 2);
                const targetIntersect = findBorderIntersection(targetRect, sourceRect.left + sourceRect.width / 2, sourceRect.top + sourceRect.height / 2);
                
                const sourceX = sourceIntersect.x - containerRect.left;
                const sourceY = sourceIntersect.y - containerRect.top;
                const targetX = targetIntersect.x - containerRect.left;
                const targetY = targetIntersect.y - containerRect.top;
                
                const dx = targetX - sourceX;
                const dy = targetY - sourceY;
                const length = Math.sqrt(dx * dx + dy * dy);
                const angle = Math.atan2(dy, dx) * 180 / Math.PI;
                
                html += `
                <div class="relationship-line" style="left: ${sourceX}px; top: ${sourceY}px; width: ${length}px; transform: rotate(${angle}deg);"></div>
                <div class="relationship-label" style="left: ${sourceX + dx / 2 - 30}px; top: ${sourceY + dy / 2 - 10}px;">
                    ${relationship.label}
                </div>
                `;
            }
        });
        
        html += `
                    </div>
                    <div class="legend">
                        <div class="legend-item">
                            <div class="legend-color legend-pk"></div>
                            <span>Primary Key</span>
                        </div>
                        <div class="legend-item">
                            <div class="legend-color legend-fk"></div>
                            <span>Foreign Key</span>
                        </div>
                    </div>
                </div>
                
                <div class="schema-section">
                    <h2>Tables</h2>
        `;
        
        schema.tables.forEach(table => {
            html += `
            <div class="table-schema">
                <div class="table-header">
                    <div class="table-title">${table.name}</div>
                    <div class="table-description">${table.description || 'No description available'}</div>
                </div>
                <table class="schema-table">
                    <thead>
                        <tr>
                            <th>Column Name</th>
                            <th>Data Type</th>
                            <th>Constraints</th>
                            <th>Description</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            table.columns.forEach(column => {
                let constraints = '';
                if (column.primaryKey) constraints += '<span class="column-constraint constraint-pk">PK</span>';
                if (column.foreignKey) constraints += '<span class="column-constraint constraint-fk">FK</span>';
                if (column.nullable === false) constraints += '<span class="column-constraint constraint-nn">NOT NULL</span>';
                
                html += `
                    <tr>
                        <td class="column-name">${column.name}</td>
                        <td><code class="column-type">${column.type}</code></td>
                        <td>${constraints}</td>
                        <td class="column-description">${column.description || ''}</td>
                    </tr>
                `;
            });
            
            html += `
                    </tbody>
                </table>
            </div>
            `;
        });
        
        html += `
                </div>
            </div>
        </body>
        </html>
        `;
        
        return html;
    }
    
    function showMessage(message, type) {
        inputMessage.textContent = message;
        inputMessage.className = type === 'error' ? 'error-message' : 'success-message';
        inputMessage.classList.remove('hidden');
        
        if (type === 'success') {
            setTimeout(() => {
                inputMessage.classList.add('hidden');
            }, 3000);
        }
    }
});