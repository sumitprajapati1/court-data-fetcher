class HistoryManager {
    constructor() {
        this.apiBase = '/api';
        this.currentPage = 1;
        this.currentFilters = {};
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadHistory();
    }

    bindEvents() {
        document.getElementById('applyFilters').addEventListener('click', () => {
            this.applyFilters();
        });

        document.getElementById('clearFilters').addEventListener('click', () => {
            this.clearFilters();
        });

        // Auto-apply filters on Enter key
        ['statusFilter', 'searchFilter', 'limitFilter'].forEach(id => {
            document.getElementById(id).addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.applyFilters();
                }
            });
        });
    }

    applyFilters() {
        this.currentFilters = {
            status: document.getElementById('statusFilter').value,
            search: document.getElementById('searchFilter').value,
            limit: document.getElementById('limitFilter').value || 10,
        };
        this.currentPage = 1;
        this.loadHistory();
    }

    clearFilters() {
        document.getElementById('statusFilter').value = '';
        document.getElementById('searchFilter').value = '';
        document.getElementById('limitFilter').value = '10';
        this.currentFilters = {};
        this.currentPage = 1;
        this.loadHistory();
    }

    async loadHistory() {
        this.showLoading();
        this.hideResults();
        this.hideNoResults();

        try {
            const params = new URLSearchParams({
                page: this.currentPage,
                limit: this.currentFilters.limit || 10,
                ...this.currentFilters
            });

            const response = await fetch(`${this.apiBase}/history?${params}`);
            const data = await response.json();

            if (data.success) {
                if (data.data.queries.length === 0) {
                    this.showNoResults();
                } else {
                    this.displayHistory(data.data);
                    this.displayPagination(data.data.pagination);
                    this.showResults();
                }
            } else {
                throw new Error(data.message || 'Failed to load history');
            }

        } catch (error) {
            console.error('History load error:', error);
            this.showError('Failed to load query history. Please try again.');
        } finally {
            this.hideLoading();
        }
    }

    displayHistory(data) {
        const tbody = document.getElementById('historyTableBody');
        const totalCount = document.getElementById('totalCount');
        
        totalCount.textContent = `${data.pagination.totalItems} queries`;

        let html = '';
        data.queries.forEach(query => {
            const statusBadge = this.getStatusBadge(query.status);
            const executionTime = query.executionTime ? `${query.executionTime}ms` : 'N/A';
            const date = new Date(query.createdAt).toLocaleDateString('en-IN', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });

            html += `
                <tr>
                    <td>
                        <span class="badge bg-light text-dark">#${query.id}</span>
                    </td>
                    <td>
                        <div class="fw-bold">${query.caseType} ${query.caseNumber}/${query.filingYear}</div>
                        ${query.ipAddress ? `<small class="text-muted">IP: ${query.ipAddress}</small>` : ''}
                    </td>
                    <td>${statusBadge}</td>
                    <td>
                        <span class="badge bg-info">${executionTime}</span>
                    </td>
                    <td>
                        <small>${date}</small>
                    </td>
                    <td>
                        <div class="btn-group btn-group-sm">
                            <button class="btn btn-outline-primary" onclick="historyManager.viewDetails(${query.id})">
                                <i class="bi bi-eye"></i>
                            </button>
                            <button class="btn btn-outline-success" onclick="historyManager.repeatSearch('${query.caseType}', '${query.caseNumber}', '${query.filingYear}')">
                                <i class="bi bi-arrow-repeat"></i>
                            </button>
                            <button class="btn btn-outline-danger" onclick="historyManager.deleteQuery(${query.id})">
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;
    }

    displayPagination(pagination) {
        const paginationEl = document.getElementById('pagination');
        let html = '';

        // Previous button
        html += `
            <li class="page-item ${!pagination.hasPrev ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="historyManager.goToPage(${pagination.currentPage - 1})" 
                   ${!pagination.hasPrev ? 'tabindex="-1"' : ''}>
                    <i class="bi bi-chevron-left"></i>
                </a>
            </li>
        `;

        // Page numbers
        const startPage = Math.max(1, pagination.currentPage - 2);
        const endPage = Math.min(pagination.totalPages, pagination.currentPage + 2);

        if (startPage > 1) {
            html += `<li class="page-item"><a class="page-link" href="#" onclick="historyManager.goToPage(1)">1</a></li>`;
            if (startPage > 2) {
                html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            }
        }

        for (let i = startPage; i <= endPage; i++) {
            html += `
                <li class="page-item ${i === pagination.currentPage ? 'active' : ''}">
                    <a class="page-link" href="#" onclick="historyManager.goToPage(${i})">${i}</a>
                </li>
            `;
        }

        if (endPage < pagination.totalPages) {
            if (endPage < pagination.totalPages - 1) {
                html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            }
            html += `<li class="page-item"><a class="page-link" href="#" onclick="historyManager.goToPage(${pagination.totalPages})">${pagination.totalPages}</a></li>`;
        }

        // Next button
        html += `
            <li class="page-item ${!pagination.hasNext ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="historyManager.goToPage(${pagination.currentPage + 1})"
                   ${!pagination.hasNext ? 'tabindex="-1"' : ''}>
                    <i class="bi bi-chevron-right"></i>
                </a>
            </li>
        `;

        paginationEl.innerHTML = html;
        document.getElementById('paginationSection').style.display = 'block';
    }

    getStatusBadge(status) {
        switch (status) {
            case 'success':
                return '<span class="badge bg-success">Success</span>';
            case 'error':
                return '<span class="badge bg-danger">Error</span>';
            case 'pending':
                return '<span class="badge bg-warning">Pending</span>';
            default:
                return '<span class="badge bg-secondary">Unknown</span>';
        }
    }

    async viewDetails(queryId) {
        try {
            const response = await fetch(`${this.apiBase}/history/${queryId}`);
            const data = await response.json();

            if (data.success) {
                this.showDetailsModal(data.data);
            } else {
                throw new Error(data.message || 'Failed to load query details');
            }

        } catch (error) {
            console.error('Details load error:', error);
            alert('Failed to load query details. Please try again.');
        }
    }

    showDetailsModal(query) {
        const modalBody = document.getElementById('queryDetailsBody');
        const responseData = query.responseData;

        let html = `
            <div class="row mb-4">
                <div class="col-md-6">
                    <h6 class="text-primary">Query Information</h6>
                    <table class="table table-sm">
                        <tr><th>ID:</th><td>#${query.id}</td></tr>
                        <tr><th>Case:</th><td>${query.caseType} ${query.caseNumber}/${query.filingYear}</td></tr>
                        <tr><th>Status:</th><td>${this.getStatusBadge(query.status)}</td></tr>
                        <tr><th>Execution Time:</th><td>${query.executionTime ? query.executionTime + 'ms' : 'N/A'}</td></tr>
                        <tr><th>Created:</th><td>${new Date(query.createdAt).toLocaleString()}</td></tr>
                    </table>
                </div>
                <div class="col-md-6">
                    <h6 class="text-primary">Technical Details</h6>
                    <table class="table table-sm">
                        <tr><th>IP Address:</th><td>${query.ipAddress || 'N/A'}</td></tr>
                        <tr><th>Updated:</th><td>${new Date(query.updatedAt).toLocaleString()}</td></tr>
                    </table>
                </div>
            </div>
        `;

        if (query.status === 'error' && query.errorMessage) {
            html += `
                <div class="alert alert-danger">
                    <h6 class="alert-heading">Error Details</h6>
                    <p class="mb-0">${query.errorMessage}</p>
                </div>
            `;
        }

        if (responseData && query.status === 'success') {
            html += `
                <h6 class="text-primary">Response Data</h6>
                <div class="card bg-light">
                    <div class="card-body">
                        <pre class="mb-0" style="max-height: 300px; overflow-y: auto;">${JSON.stringify(responseData, null, 2)}</pre>
                    </div>
                </div>
            `;
        }

        modalBody.innerHTML = html;
        new bootstrap.Modal(document.getElementById('queryDetailsModal')).show();
    }

    repeatSearch(caseType, caseNumber, filingYear) {
        const url = `/?caseType=${encodeURIComponent(caseType)}&caseNumber=${encodeURIComponent(caseNumber)}&filingYear=${encodeURIComponent(filingYear)}`;
        window.location.href = url;
    }

    async deleteQuery(queryId) {
        if (!confirm('Are you sure you want to delete this query? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await fetch(`${this.apiBase}/history/${queryId}`, {
                method: 'DELETE'
            });

            const data = await response.json();

            if (data.success) {
                alert('Query deleted successfully');
                this.loadHistory(); // Reload current page
            } else {
                throw new Error(data.message || 'Failed to delete query');
            }

        } catch (error) {
            console.error('Delete error:', error);
            alert('Failed to delete query. Please try again.');
        }
    }

    goToPage(page) {
        if (page < 1) return;
        this.currentPage = page;
        this.loadHistory();
    }

    showLoading() {
        document.getElementById('loadingIndicator').style.display = 'block';
    }

    hideLoading() {
        document.getElementById('loadingIndicator').style.display = 'none';
    }

    showResults() {
        document.getElementById('historySection').style.display = 'block';
    }

    hideResults() {
        document.getElementById('historySection').style.display = 'none';
        document.getElementById('paginationSection').style.display = 'none';
    }

    showNoResults() {
        document.getElementById('noResults').style.display = 'block';
    }

    hideNoResults() {
        document.getElementById('noResults').style.display = 'none';
    }

    showError(message) {
        alert(message); // You could replace this with a more elegant toast notification
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.historyManager = new HistoryManager();
});