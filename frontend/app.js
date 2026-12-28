
const API_URL = "/api";

const form = document.getElementById("incident-form");
const incidentList = document.getElementById("incident-list");
const formMessage = document.getElementById("form-message");

async function apiRequest(path, options = {}) {
    const response = await fetch(API_URL + path, options);

    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Request failed");
    }

    return response.json();
}

async function checkHealth() {
    const status = document.getElementById("system-status");
    const pod = document.getElementById("backend-pod");

    try {
        const health = await apiRequest("/health");
        await apiRequest("/ready");

        status.textContent = "System Operational";
        status.className = "system-status online";
        pod.textContent = "Backend: " + health.pod;
    } catch (error) {
        status.textContent = "Service Unavailable";
        status.className = "system-status offline";
        pod.textContent = "Backend: Unavailable";
    }
}

function updateStats(incidents) {
    document.getElementById("total-count").textContent = incidents.length;

    document.getElementById("open-count").textContent =
        incidents.filter(item => item.status === "Open").length;

    document.getElementById("progress-count").textContent =
        incidents.filter(item => item.status === "In Progress").length;

    document.getElementById("resolved-count").textContent =
        incidents.filter(item => item.status === "Resolved").length;
}

function showMessage(message, type) {
    formMessage.textContent = message;
    formMessage.className = type;
}

function createCell(row, value) {
    const cell = document.createElement("td");
    cell.textContent = value;
    row.appendChild(cell);
    return cell;
}

function renderIncidents(incidents) {
    incidentList.replaceChildren();

    document.getElementById("empty-message").hidden =
        incidents.length !== 0;

    incidents.forEach(incident => {
        const row = document.createElement("tr");

        createCell(row, "#" + incident.id);

        const details = createCell(row, "");

        const title = document.createElement("strong");
        title.textContent = incident.title;

        const description = document.createElement("small");
        description.textContent = incident.description;

        details.append(title, description);

        const priorityCell = createCell(row, "");
        const badge = document.createElement("span");

        badge.className = "badge " + incident.priority.toLowerCase();
        badge.textContent = incident.priority;
        priorityCell.appendChild(badge);

        const statusCell = createCell(row, "");
        const select = document.createElement("select");

        ["Open", "In Progress", "Resolved"].forEach(status => {
            const option = document.createElement("option");
            option.value = status;
            option.textContent = status;
            option.selected = status === incident.status;
            select.appendChild(option);
        });

        select.setAttribute("aria-label", "Update incident status");

        select.addEventListener("change", () => {
            updateIncident(incident.id, select.value);
        });

        statusCell.appendChild(select);

        createCell(row, new Date(incident.created_at)
            .toLocaleDateString("en-GB"));

        const actions = createCell(row, "");
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-button";

        deleteButton.addEventListener("click", () => {
            deleteIncident(incident.id);
        });

        actions.appendChild(deleteButton);
        incidentList.appendChild(row);
    });
}

async function loadIncidents() {
    try {
        const incidents = await apiRequest("/incidents");
        renderIncidents(incidents);
        updateStats(incidents);
    } catch (error) {
        showMessage("Unable to load incidents.", "error");
    }
}

form.addEventListener("submit", async event => {
    event.preventDefault();

    const incident = {
        title: document.getElementById("title").value.trim(),
        description: document.getElementById("description").value.trim(),
        priority: document.getElementById("priority").value
    };

    const submitButton = form.querySelector("button[type='submit']");
    submitButton.disabled = true;

    try {
        await apiRequest("/incidents", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(incident)
        });

        form.reset();
        showMessage("Incident created successfully.", "success");
        await loadIncidents();
    } catch (error) {
        showMessage(error.message, "error");
    } finally {
        submitButton.disabled = false;
    }
});

async function updateIncident(id, status) {
    try {
        await apiRequest("/incidents/" + id, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ status })
        });

        await loadIncidents();
        showMessage("Incident updated successfully.", "success");
    } catch (error) {
        await loadIncidents();
        showMessage(error.message, "error");
    }
}

async function deleteIncident(id) {
    if (!confirm("Are you sure you want to delete this incident?")) {
        return;
    }

    try {
        await apiRequest("/incidents/" + id, {
            method: "DELETE"
        });

        await loadIncidents();
        showMessage("Incident deleted successfully.", "success");
    } catch (error) {
        showMessage(error.message, "error");
    }
}

document.getElementById("refresh-button")
    .addEventListener("click", () => {
        loadIncidents();
        checkHealth();
    });

document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
        document.querySelectorAll(".nav-link").forEach(item => {
            item.classList.remove("active");
        });

        link.classList.add("active");
    });
});

loadIncidents();
checkHealth();

setInterval(checkHealth, 5000);
