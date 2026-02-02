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

    if (!response.ok) {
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
            expand_system_disk_by_gb: parseInt(document.getElementById('systemDisk').value),
            gpu_spec_uuid: document.getElementById('gpuSpec').value,
            application_uuid: document.getElementById('applicationUuid').value,
            application_version: document.getElementById('applicationVersion').value || 'latest'
        };

        const baseName = document.getElementById('instanceName').value.trim();
        
        for (let i = 1; i <= createCount; i++) {
            const data = { ...baseData };
            if (baseName) {
                data.instance_name = `${baseName}-${i}`;
            } else {
                data.instance_name = `实例-${i}`;
            }

            try {
                const result = await apiRequest('/create', 'POST', data);
                showToast(`实例 ${i}/${createCount} 创建成功！`, 'success');
            } catch (error) {
                showToast(`实例 ${i}/${createCount} 创建失败: ${error.message}`, 'error');
            }
        }
        
        // 操作后刷新列表
        getInstanceList();
    } catch (error) {
        showToast(error.message, 'error');
    }
});



async function startInstance() {
    const instanceUuid = document.getElementById('instanceUuid').value.trim();
    if (!instanceUuid) {
        showToast('请输入实例ID', 'error');
        return;
    }

    if (!confirm(`确定要开机实例 ${instanceUuid} 吗？`)) return;

    try {
        const result = await apiRequest('/power_on', 'POST', { 
            instance_uuid: instanceUuid,
            payload: 'gpu'
        });
        showToast('开机指令已发送', 'success');
        
        // 操作后刷新列表
        getInstanceList();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function stopInstance() {
    const instanceUuid = document.getElementById('instanceUuid').value.trim();
    if (!instanceUuid) {
        showToast('请输入实例ID', 'error');
        return;
    }

    if (!confirm(`确定要关机实例 ${instanceUuid} 吗？`)) return;

    try {
        const result = await apiRequest('/power_off', 'POST', { instance_uuid: instanceUuid });
        showToast('关机指令已发送', 'success');
        
        // 操作后刷新列表
        getInstanceList();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function releaseInstance() {
    const instanceUuid = document.getElementById('instanceUuid').value.trim();
    if (!instanceUuid) {
        showToast('请输入实例ID', 'error');
        return;
    }

    if (!confirm(`⚠️ 确定要释放实例 ${instanceUuid} 吗？此操作不可恢复！`)) return;

    try {
        const result = await apiRequest('/release', 'POST', { instance_uuid: instanceUuid });
        showToast('释放指令已发送', 'success');
        
        // 操作后刷新列表
        getInstanceList();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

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
    } catch (error) {
        showToast(error.message, 'error');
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
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <label style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="selectAllInstances"> 全选
            </label>
        </div>
    ` + list.map(instance => {
        const statusClass = instance.status === 'running' ? 'running' :
                           instance.status === 'stopped' ? 'stopped' : 'pending';

        return `
            <div class="instance-item ${statusClass}">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                    <h4>${instance.uuid} <span class="status-badge status-${statusClass}">${instance.status}</span></h4>
                    <input type="checkbox" class="instance-checkbox" value="${instance.uuid}">
                </div>
                <div class="instance-info">
                    <span>📍 地域: ${instance.region_name || instance.region_sign}</span>
                    <span>🎮 GPU数量: ${instance.req_gpu_amount}</span>
                    <span>💰 计费: ${instance.charge_type}</span>
                    <span>� 模式: ${instance.start_mode}</span>
                    <span>�� 创建: ${instance.created_at}</span>
                    <span>🕐 状态变更: ${instance.status_at}</span>
                    ${instance.sub_status ? `<span>📋 子状态: ${instance.sub_status}</span>` : ''}
                    ${instance.machine_id ? `<span>🖥️ 机器ID: ${instance.machine_id}</span>` : ''}
                    ${instance.machine_alias ? `<span>🏷️ 机器别名: ${instance.machine_alias}</span>` : ''}
                    ${instance.started_at?.Valid ? `<span>▶️ 开机时间: ${instance.started_at.Time}</span>` : ''}
                    ${instance.stopped_at?.Valid ? `<span>⏹️ 关机时间: ${instance.stopped_at.Time}</span>` : ''}
                    ${instance.expired_at?.Valid ? `<span>⏰ 过期时间: ${instance.expired_at.Time}</span>` : ''}
                </div>
                <div class="instance-actions">
                    ${instance.status !== 'running' ? `<button class="btn btn-success" style="padding: 8px 16px; font-size: 12px;" onclick="quickStart('${instance.uuid}')">开机</button>` : ''}
                    ${instance.status === 'running' ? `<button class="btn" style="padding: 8px 16px; font-size: 12px; background: #ed8936;" onclick="quickStop('${instance.uuid}')">关机</button>` : ''}
                    <button class="btn btn-danger" style="padding: 8px 16px; font-size: 12px;" onclick="quickRelease('${instance.uuid}')">释放</button>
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



function quickStart(uuid) {
    document.getElementById('instanceUuid').value = uuid;
    startInstance();
}

function quickStop(uuid) {
    document.getElementById('instanceUuid').value = uuid;
    stopInstance();
}

function quickRelease(uuid) {
    document.getElementById('instanceUuid').value = uuid;
    releaseInstance();
}

function getSelectedInstances() {
    const checkboxes = document.querySelectorAll('.instance-checkbox:checked');
    return Array.from(checkboxes).map(cb => cb.value);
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

    for (const uuid of selectedInstances) {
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

    for (const uuid of selectedInstances) {
        try {
            await apiRequest('/power_off', 'POST', { instance_uuid: uuid });
            successCount++;
        } catch (error) {
            failCount++;
            showToast(`实例 ${uuid} 关机失败: ${error.message}`, 'error');
        }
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

    for (const uuid of selectedInstances) {
        try {
            await apiRequest('/release', 'POST', { instance_uuid: uuid });
            successCount++;
        } catch (error) {
            failCount++;
            showToast(`实例 ${uuid} 释放失败: ${error.message}`, 'error');
        }
    }

    showToast(`批量释放完成：成功 ${successCount} 个，失败 ${failCount} 个`, successCount > 0 ? 'success' : 'error');
    getInstanceList();
}

window.addEventListener('load', () => {
    const savedToken = getToken();
    if (savedToken) {
        document.getElementById('tokenInput').value = savedToken;
    }
});
