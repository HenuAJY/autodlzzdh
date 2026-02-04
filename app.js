const API_BASE = 'https://www.autodl.art/api/v1/adl_dev/dev/instance/pro';

function getToken() {
    return localStorage.getItem('autodl_token') || '';
}

function setToken(token) {
    localStorage.setItem('autodl_token', token);
}

function clearToken() {
    localStorage.removeItem('autodl_token');
    document.getElementById('tokenInput').value = '';
    showToast('Token已清除', 'success');
}

function saveToken() {
    const token = document.getElementById('tokenInput').value.trim();
    if (!token) {
        showToast('请输入Token', 'error');
        return;
    }
    setToken(token);
    showToast('Token已保存', 'success');
}

function getHeaders() {
    const token = getToken();
    if (!token) {
        throw new Error('请先配置API Token');
    }
    return {
        'Authorization': token,
        'Content-Type': 'application/json'
    };
}

function formatJSON(data) {
    return JSON.stringify(data, null, 2);
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

async function apiRequest(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: getHeaders()
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE}${endpoint}`, options);
    const data = await response.json();

    if (!response.ok || data.code !== 'Success') {
        throw new Error(data.msg || `HTTP ${response.status}`);
    }

    return data;
}

document.getElementById('createInstanceForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    try {
        const createCount = parseInt(document.getElementById('createCount').value) || 1;
        const baseData = {
            req_gpu_amount: parseInt(document.getElementById('gpuAmount').value),
            expand_system_disk_by_gb: 0, // 系统盘扩容固定为0
            gpu_spec_uuid: document.getElementById('gpuSpecUuid').value, // 使用用户选择的算力规格
            application_uuid: document.getElementById('applicationUuid').value,
            application_version: document.getElementById('applicationVersion').value || 'latest',
            instance_name: '字字动画' // 实例备注固定为"字字动画"
        };

        let allSuccess = true;
        
        for (let i = 1; i <= createCount; i++) {
            const data = { ...baseData };
            
            try {
                const result = await apiRequest('/create', 'POST', data);
                showToast(`实例 ${i}/${createCount} 创建成功！`, 'success');
            } catch (error) {
                showToast(`实例 ${i}/${createCount} 创建失败: ${error.message}`, 'error');
                allSuccess = false;
            }
        }
        
        // 只有全部成功才刷新列表
        if (allSuccess) {
            getInstanceList();
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
});




async function getInstanceList(showToastFlag = true) {
    try {
        const pageIndex = parseInt(document.getElementById('pageIndex').value) || 1;
        const pageSize = parseInt(document.getElementById('pageSize').value) || 10;

        const result = await apiRequest('/list', 'POST', {
            page_index: pageIndex,
            page_size: pageSize
        });

        if (showToastFlag) {
            showToast('获取成功', 'success');
        }
        renderInstanceList(result);
        
        // 更新分页信息
        updatePaginationInfo(result?.data);
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function updatePaginationInfo(paginationData) {
    if (!paginationData) return;
    
    const currentPage = paginationData.page_index || 1;
    const totalPages = paginationData.max_page || 1;
    const totalItems = paginationData.result_total || 0;
    const pageSize = paginationData.page_size || 10;
    
    // 更新UI
    document.getElementById('currentPage').textContent = currentPage;
    document.getElementById('totalPages').textContent = totalPages;
    document.getElementById('pageIndex').value = currentPage;
    
    // 更新实例总数量
    const instanceCountElement = document.getElementById('instanceCount');
    if (instanceCountElement) {
        instanceCountElement.textContent = `共 ${totalItems} 个实例`;
    }
    
    // 更新按钮状态
    const prevBtn = document.querySelector('.pagination-btn:first-child');
    const nextBtn = document.querySelector('.pagination-btn:last-child');
    
    if (prevBtn) {
        prevBtn.disabled = currentPage <= 1;
    }
    if (nextBtn) {
        nextBtn.disabled = currentPage >= totalPages;
    }
}

function renderInstanceList(data) {
    const container = document.getElementById('instanceListContainer');
    const list = data?.data?.list || [];

    if (list.length === 0) {
        container.innerHTML = '<p style="color: #718096; text-align: center;">暂无实例数据</p>';
        return;
    }

    container.innerHTML = `
        <div class="instance-list-header">
            <div style="width: 30px;"></div>
            <div style="width: 60px;">序号</div>
            <div style="flex: 1;">UUID</div>
            <div style="width: 120px;">状态</div>
            <div style="width: 100px;">GPU数量</div>
            <div style="width: 150px;">实例名称</div>
            <div style="width: 120px;">应用版本</div>
            <div style="width: 150px; text-align: right;">操作</div>
        </div>
    ` + list.map((instance, index) => {
        const statusClass = instance.status === 'running' ? 'running' :
                           instance.status === 'stopped' ? 'stopped' : 'pending';
        
        const version = instance.cg_application_info?.current_version || '未知';
        const name = instance.name || '未命名';
        const serialNumber = index + 1;

        return `
            <div class="instance-item-row ${statusClass}">
                <div style="width: 30px;"><input type="checkbox" class="instance-checkbox" value="${instance.uuid}"></div>
                <div style="width: 60px;">${serialNumber}</div>
                <div style="flex: 1; font-weight: 500;">${instance.uuid}</div>
                <div style="width: 120px;"><span class="status-badge status-${statusClass}">${instance.status}</span></div>
                <div style="width: 100px;">${instance.req_gpu_amount}</div>
                <div style="width: 150px;">${name}</div>
                <div style="width: 120px;">${version}</div>
                <div style="width: 150px; text-align: right; display: flex; gap: 8px; justify-content: flex-end;">
                    ${instance.status !== 'running' ? `<button class="btn btn-success small" onclick="quickStart('${instance.uuid}')">开机</button>` : ''}
                    ${instance.status === 'running' ? `<button class="btn btn-warning small" onclick="quickStop('${instance.uuid}')">关机</button>` : ''}
                    <button class="btn btn-danger small" onclick="quickRelease('${instance.uuid}')">释放</button>
                </div>
            </div>
        `;
    }).join('');
    
    // 添加全选功能
    document.getElementById('selectAllInstances').addEventListener('change', function() {
        const checkboxes = document.querySelectorAll('.instance-checkbox');
        checkboxes.forEach(cb => {
            cb.checked = this.checked;
        });
    });
}



async function quickStart(uuid) {
    if (!confirm(`确定要开机实例 ${uuid} 吗？`)) return;

    try {
        await apiRequest('/power_on', 'POST', { 
            instance_uuid: uuid,
            payload: 'gpu'
        });
        showToast('开机指令已发送', 'success');
        getInstanceList();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function quickStop(uuid) {
    if (!confirm(`确定要关机实例 ${uuid} 吗？`)) return;

    try {
        await apiRequest('/power_off', 'POST', { instance_uuid: uuid });
        showToast('关机指令已发送', 'success');
        getInstanceList();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function quickRelease(uuid) {
    if (!confirm(`⚠️ 确定要释放实例 ${uuid} 吗？此操作不可恢复！`)) return;

    try {
        await apiRequest('/release', 'POST', { instance_uuid: uuid });
        showToast('释放指令已发送', 'success');
        getInstanceList();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function getSelectedInstances() {
    const checkboxes = document.querySelectorAll('.instance-checkbox:checked');
    return Array.from(checkboxes).map(cb => cb.value);
}

function previousPage() {
    const pageIndexInput = document.getElementById('pageIndex');
    let currentPage = parseInt(pageIndexInput.value) || 1;
    if (currentPage > 1) {
        pageIndexInput.value = currentPage - 1;
        getInstanceList();
    }
}

function nextPage() {
    const pageIndexInput = document.getElementById('pageIndex');
    let currentPage = parseInt(pageIndexInput.value) || 1;
    pageIndexInput.value = currentPage + 1;
    getInstanceList();
}

function showProgress(message) {
    const container = document.getElementById('toastContainer');
    const progress = document.createElement('div');
    progress.className = 'toast';
    progress.style.background = '#4299e1';
    progress.textContent = message;
    progress.id = 'batch-progress';
    
    // 移除旧的进度条
    const oldProgress = document.getElementById('batch-progress');
    if (oldProgress) {
        oldProgress.remove();
    }
    
    container.appendChild(progress);
    return progress;
}

async function batchStart() {
    const selectedInstances = getSelectedInstances();
    if (selectedInstances.length === 0) {
        showToast('请选择要开机的实例', 'error');
        return;
    }

    if (!confirm(`确定要开机 ${selectedInstances.length} 个实例吗？`)) return;

    let successCount = 0;
    let failCount = 0;
    let currentIndex = 0;

    for (const uuid of selectedInstances) {
        currentIndex++;
        
        // 显示进度
        showProgress(`开机中 ${currentIndex}/${selectedInstances.length} (成功: ${successCount}, 失败: ${failCount})`);

        try {
            await apiRequest('/power_on', 'POST', { 
                instance_uuid: uuid,
                payload: 'gpu'
            });
            successCount++;
        } catch (error) {
            failCount++;
            showToast(`实例 ${uuid} 开机失败: ${error.message}`, 'error');
        }
    }

    // 移除进度条
    const progress = document.getElementById('batch-progress');
    if (progress) {
        progress.remove();
    }

    showToast(`批量开机完成：成功 ${successCount} 个，失败 ${failCount} 个`, successCount > 0 ? 'success' : 'error');
    getInstanceList();
}

async function batchStop() {
    const selectedInstances = getSelectedInstances();
    if (selectedInstances.length === 0) {
        showToast('请选择要关机的实例', 'error');
        return;
    }

    if (!confirm(`确定要关机 ${selectedInstances.length} 个实例吗？`)) return;

    let successCount = 0;
    let failCount = 0;
    let currentIndex = 0;

    for (const uuid of selectedInstances) {
        currentIndex++;
        
        // 显示进度
        showProgress(`关机中 ${currentIndex}/${selectedInstances.length} (成功: ${successCount}, 失败: ${failCount})`);

        try {
            await apiRequest('/power_off', 'POST', { instance_uuid: uuid });
            successCount++;
        } catch (error) {
            failCount++;
            showToast(`实例 ${uuid} 关机失败: ${error.message}`, 'error');
        }
    }

    // 移除进度条
    const progress = document.getElementById('batch-progress');
    if (progress) {
        progress.remove();
    }

    showToast(`批量关机完成：成功 ${successCount} 个，失败 ${failCount} 个`, successCount > 0 ? 'success' : 'error');
    getInstanceList();
}

async function batchRelease() {
    const selectedInstances = getSelectedInstances();
    if (selectedInstances.length === 0) {
        showToast('请选择要释放的实例', 'error');
        return;
    }

    if (!confirm(`⚠️ 确定要释放 ${selectedInstances.length} 个实例吗？此操作不可恢复！`)) return;

    let successCount = 0;
    let failCount = 0;
    let currentIndex = 0;

    for (const uuid of selectedInstances) {
        currentIndex++;
        
        // 显示进度
        showProgress(`释放中 ${currentIndex}/${selectedInstances.length} (成功: ${successCount}, 失败: ${failCount})`);

        try {
            await apiRequest('/release', 'POST', { instance_uuid: uuid });
            successCount++;
        } catch (error) {
            failCount++;
            showToast(`实例 ${uuid} 释放失败: ${error.message}`, 'error');
        }
    }

    // 移除进度条
    const progress = document.getElementById('batch-progress');
    if (progress) {
        progress.remove();
    }

    showToast(`批量释放完成：成功 ${successCount} 个，失败 ${failCount} 个`, successCount > 0 ? 'success' : 'error');
    getInstanceList();
}

async function batchExportComfyUI() {
    const selectedInstances = getSelectedInstances();
    if (selectedInstances.length === 0) {
        showToast('请选择要导出的实例', 'error');
        return;
    }

    try {
        // 显示进度
        showProgress('正在获取实例详情...');

        // 生成ComfyUI URLs
        const urls = [];
        
        for (const uuid of selectedInstances) {
            try {
                // 调用获取实例详情API
                const instanceDetail = await apiRequest(`/snapshot?instance_uuid=${uuid}`, 'GET');
                
                // 从API返回结果中提取service_6006_domain
                const domain = instanceDetail.data.service_6006_domain;
                if (domain) {
                    urls.push(`https://${domain}/`);
                } else {
                    urls.push(`实例 ${uuid} 没有ComfyUI URL`);
                }
            } catch (error) {
                urls.push(`实例 ${uuid} 获取详情失败: ${error.message}`);
            }
        }

        // 创建txt内容
        const content = urls.join('\n');

        // 创建并下载文件
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `comfyui-urls-${new Date().getTime()}.txt`;
        a.click();
        URL.revokeObjectURL(url);

        // 移除进度条
        const progress = document.getElementById('batch-progress');
        if (progress) {
            progress.remove();
        }

        showToast(`成功导出 ${selectedInstances.length} 个ComfyUI URL`, 'success');
    } catch (error) {
        // 移除进度条
        const progress = document.getElementById('batch-progress');
        if (progress) {
            progress.remove();
        }
        
        showToast(error.message, 'error');
    }
}

window.addEventListener('load', () => {
    const savedToken = getToken();
    if (savedToken) {
        document.getElementById('tokenInput').value = savedToken;
    }
});