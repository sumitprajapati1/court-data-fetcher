class CourtDataFetcher {
    constructor() {
        this.apiBase = '/api';
        this.init();
    }

    async init() {
        await this.loadFormData();
        this.bindEvents();
        this.loadRecentSearches();
    }

    async loadFormData() {
        try {
            // Load case types
            console.log('Loading case types...');
            const caseTypesResponse = await fetch(`${this.apiBase}/case-types`);
            const caseTypesData = await caseTypesResponse.json();
            
            if (caseTypesData.success) {
                console.log('Case types loaded:', caseTypesData.data);
                this.populateSelect('caseType', caseTypesData.data);
            } else {
                console.error('Failed to load case types:', caseTypesData);
            }

            // Load filing years
            console.log('Loading filing years...');
            const yearsResponse = await fetch(`${this.apiBase}/filing-years`);
            const yearsData = await yearsResponse.json();
            
            if (yearsData.success) {
                console.log('Filing years loaded:', yearsData.data);
                this.populateSelect('filingYear', yearsData.data);
            } else {
                console.error('Failed to load filing years:', yearsData);
            }

        } catch (error) {
            console.error('Failed to load form data:', error);
            this.showError('Failed to load form options. Please refresh the page.');
        }
    }

    populateSelect(selectId, options) {
        const select = document.getElementById(selectId);
        console.log(`Populating ${selectId} with options:`, options);
        
        // Clear existing options except the first one
        while (select.children.length > 1) {
            select.removeChild(select.lastChild);
        }
        
        options.forEach(option => {
            const optionElement = document.createElement('option');
            optionElement.value = option.value;
            optionElement.textContent = option.label;
            select.appendChild(optionElement);
        });
        
        console.log(`Finished populating ${selectId}, total options:`, select.children.length);
    }

    bindEvents() {
        const searchForm = document.getElementById('searchForm');
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSearch();
        });

        // Form validation
        const inputs = searchForm.querySelectorAll('input, select');
        inputs.forEach(input => {
            input.addEventListener('change', () => {
                this.validateInput(input);
            });
        });
    }

    validateInput(input) {
        input.classList.remove('is-invalid', 'is-valid');
        
        if (input.checkValidity()) {
            input.classList.add('is-valid');
        } else {
            input.classList.add('is-invalid');
        }
    }

    async handleSearch() {
        const formData = this.getFormData();
        
        console.log('Form data being sent:', formData);
        
        if (!this.validateForm(formData)) {
            return;
        }

        this.showLoading();
        this.hideResults();
        this.hideError();

        try {
            console.log('Sending search request with data:', JSON.stringify(formData));
            const response = await fetch(`${this.apiBase}/search`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData),
            });

            const data = await response.json();
            console.log('Search response:', data);

            if (data.success) {
                this.showResults(data.data);
                this.addToRecentSearches(formData, data.data);
            } else {
                this.showError(data.message || 'Search failed');
            }

        } catch (error) {
            console.error('Search error:', error);
            this.showError('Network error occurred. Please try again.');
        } finally {
            this.hideLoading();
        }
    }

    getFormData() {
        const caseType = document.getElementById('caseType').value;
        const caseNumber = document.getElementById('caseNumber').value;
        const filingYear = document.getElementById('filingYear').value;
        
        console.log('Raw form values:', {
            caseType,
            caseNumber,
            filingYear,
            caseTypeElement: document.getElementById('caseType'),
            filingYearElement: document.getElementById('filingYear')
        });
        
        return {
            caseType,
            caseNumber,
            filingYear,
        };
    }

    validateForm(data) {
        const errors = [];

        if (!data.caseType) errors.push('Case type is required');
        if (!data.caseNumber) errors.push('Case number is required');
        if (!data.filingYear) errors.push('Filing year is required');

        if (data.caseNumber && !/^[0-9]+$/.test(data.caseNumber)) {
            errors.push('Case number must contain only numbers');
        }

        if (errors.length > 0) {
            this.showError(errors.join('<br>'));
            return false;
        }

        return true;
    }

    showLoading() {
        document.getElementById('loadingIndicator').style.display = 'block';
        document.getElementById('searchBtn').disabled = true;
        document.getElementById('searchBtn').innerHTML = `
            <span class="spinner-border spinner-border-sm me-2" role="status"></span>
            Searching...
        `;
    }

    hideLoading() {
        document.getElementById('loadingIndicator').style.display = 'none';
        document.getElementById('searchBtn').disabled = false;
        document.getElementById('searchBtn').innerHTML = `
            <i class="bi bi-search me-2"></i>
            Search Case
        `;
    }

    showResults(data) {
        const resultsSection = document.getElementById('resultsSection');
        const resultsBody = document.getElementById('resultsBody');
        const executionTime = document.getElementById('executionTime');

        executionTime.textContent = `${data.executionTime}ms`;

        const caseInfo = data.caseInfo;
        
        let html = `
            <div class="row">
                <div class="col-md-6">
                    <h6 class="text-primary mb-3">
                        <i class="bi bi-info-circle me-2"></i>
                        Case Details
                    </h6>
                    <table class="table table-sm">
                        <tr>
                            <th width="40%">Query ID:</th>
                            <td>#${data.queryId}</td>
                        </tr>
                        <tr>
                            <th>Status:</th>
                            <td>
                                <span class="badge bg-info">${caseInfo.status || 'Active'}</span>
                            </td>
                        </tr>
                        <tr>
                            <th>Filing Date:</th>
                            <td>${caseInfo.filingDate || 'Not available'}</td>
                        </tr>
                        <tr>
                            <th>Next Hearing:</th>
                            <td>${caseInfo.nextHearingDate || 'Not available'}</td>
                        </tr>
                        <tr>
                            <th>Last Updated:</th>
                            <td>${new Date(caseInfo.lastModified).toLocaleString()}</td>
                        </tr>
                    </table>
                </div>
                <div class="col-md-6">
                    <h6 class="text-primary mb-3">
                        <i class="bi bi-people me-2"></i>
                        Parties
                    </h6>
                    <div class="mb-3">
                        <strong>Petitioner:</strong><br>
                        <span class="text-muted">${caseInfo.parties?.petitioner || 'Not available'}</span>
                    </div>
                    <div class="mb-3">
                        <strong>Respondent:</strong><br>
                        <span class="text-muted">${caseInfo.parties?.respondent || 'Not available'}</span>
                    </div>
                </div>
            </div>
        `;

        if (caseInfo.orders && caseInfo.orders.length > 0) {
            html += `
                <hr>
                <div class="row">
                    <div class="col-12">
                        <h6 class="text-primary mb-3">
                            <i class="bi bi-file-earmark-pdf me-2"></i>
                            Orders & Judgments (${caseInfo.orders.length})
                        </h6>
                        <div class="list-group">
            `;

            caseInfo.orders.forEach((order, index) => {
                html += `
                    <div class="list-group-item d-flex justify-content-between align-items-center">
                        <div>
                            <h6 class="mb-1">${order.title}</h6>
                            ${order.date ? `<small class="text-muted">Date: ${order.date}</small>` : ''}
                        </div>
                        <div>
                            <button class="btn btn-outline-primary btn-sm" onclick="app.downloadPdf('${order.url}', '${order.title}')">
                                <i class="bi bi-download me-1"></i>
                                Download
                            </button>
                        </div>
                    </div>
                `;
            });

            html += `
                        </div>
                    </div>
                </div>
            `;
        }

        resultsBody.innerHTML = html;
        resultsSection.style.display = 'block';
    }

    showError(message) {
        const errorSection = document.getElementById('errorSection');
        const errorMessage = document.getElementById('errorMessage');
        
        errorMessage.innerHTML = message;
        errorSection.style.display = 'block';
        
        // Auto-hide after 10 seconds
        setTimeout(() => {
            this.hideError();
        }, 10000);
    }

    hideResults() {
        document.getElementById('resultsSection').style.display = 'none';
    }

    hideError() {
        document.getElementById('errorSection').style.display = 'none';
    }

    async downloadPdf(url, title) {
        try {
            const response = await fetch(`${this.apiBase}/download-pdf?url=${encodeURIComponent(url)}`);
            
            if (!response.ok) {
                throw new Error('Download failed');
            }

            const blob = await response.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = `${title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            
            window.URL.revokeObjectURL(downloadUrl);
            
        } catch (error) {
            console.error('Download error:', error);
            alert('Failed to download PDF. Please try again.');
        }
    }

    addToRecentSearches(searchData, resultData) {
        let recentSearches = JSON.parse(localStorage.getItem('recentSearches') || '[]');
        
        const newSearch = {
            ...searchData,
            timestamp: new Date().toISOString(),
            queryId: resultData.queryId,
            status: 'success',
        };

        // Remove duplicate if exists
        recentSearches = recentSearches.filter(search => 
            !(search.caseType === searchData.caseType && 
              search.caseNumber === searchData.caseNumber && 
              search.filingYear === searchData.filingYear)
        );

        // Add to beginning
        recentSearches.unshift(newSearch);

        // Keep only last 5
        recentSearches = recentSearches.slice(0, 5);

        localStorage.setItem('recentSearches', JSON.stringify(recentSearches));
        this.displayRecentSearches(recentSearches);
    }

    loadRecentSearches() {
        const recentSearches = JSON.parse(localStorage.getItem('recentSearches') || '[]');
        this.displayRecentSearches(recentSearches);
    }

    displayRecentSearches(searches) {
        const container = document.getElementById('recentSearches');
        
        if (searches.length === 0) {
            container.innerHTML = '<p class="text-muted text-center">No recent searches</p>';
            return;
        }

        let html = '<div class="row">';
        
        searches.forEach(search => {
            html += `
                <div class="col-md-6 mb-2">
                    <div class="card card-body p-2 bg-light">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <small class="fw-bold">${search.caseType} ${search.caseNumber}/${search.filingYear}</small><br>
                                <small class="text-muted">${new Date(search.timestamp).toLocaleDateString()}</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" 
                                    onclick="app.repeatSearch('${search.caseType}', '${search.caseNumber}', '${search.filingYear}')">
                                <i class="bi bi-arrow-repeat"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        container.innerHTML = html;
    }

    repeatSearch(caseType, caseNumber, filingYear) {
        document.getElementById('caseType').value = caseType;
        document.getElementById('caseNumber').value = caseNumber;
        document.getElementById('filingYear').value = filingYear;
        
        // Scroll to form
        document.getElementById('searchForm').scrollIntoView({ behavior: 'smooth' });
    }

    // Utility method for formatting
    formatDate(dateString) {
        if (!dateString) return 'Not available';
        try {
            return new Date(dateString).toLocaleDateString('en-IN');
        } catch {
            return dateString;
        }
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new CourtDataFetcher();
});