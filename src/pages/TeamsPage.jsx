import { useCallback, useEffect, useState } from "react";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

export function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    description: "",
    members: [],
    teamLead: "",
  });

  const token = sessionStorage.getItem("pulseworks_token");

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const loadData = useCallback(async () => {
    setError("");

    try {
      const [teamResponse, employeeResponse] = await Promise.all([
        fetch(`${API_URL}/teams`, {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        }),
        fetch(`${API_URL}/employees`, {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        }),
      ]);

      if (!teamResponse.ok || !employeeResponse.ok) {
        throw new Error("Unable to load teams or employees.");
      }

      const teamData = await teamResponse.json();
      const employeeData = await employeeResponse.json();

      setTeams(Array.isArray(teamData) ? teamData : []);
      setEmployees(Array.isArray(employeeData) ? employeeData : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadData();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadData]);

  function resetForm() {
    setForm({
      name: "",
      description: "",
      members: [],
      teamLead: "",
    });
    setEditingId(null);
    setShowForm(false);
  }

  function handleMemberChange(employeeId) {
    setForm((previous) => {
      const members = previous.members.includes(employeeId)
        ? previous.members.filter((id) => id !== employeeId)
        : [...previous.members, employeeId];

      return {
        ...previous,
        members,
        teamLead: members.includes(previous.teamLead)
          ? previous.teamLead
          : "",
      };
    });
  }

  function editTeam(team) {
    setEditingId(team._id);

    setForm({
      name: team.name || "",
      description: team.description || "",
      members: (team.members || []).map((member) =>
        typeof member === "object" ? member._id : member
      ),
      teamLead:
        typeof team.teamLead === "object"
          ? team.teamLead?._id || ""
          : team.teamLead || "",
    });

    setShowForm(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("Team name is required.");
      return;
    }

    if (form.teamLead && !form.members.includes(form.teamLead)) {
      setError("Team lead must be included in team members.");
      return;
    }

    const url = editingId
      ? `${API_URL}/teams/${editingId}`
      : `${API_URL}/teams`;

    try {
      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers,
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          members: form.members,
          teamLead: form.teamLead || null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save team.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTeam(id) {
    if (!window.confirm("Are you sure you want to delete this team?")) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/teams/${id}`, {
        method: "DELETE",
        headers,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to delete team.");
      }

      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h1>Team Management</h1>
          <p>Manage teams, members and team leaders.</p>
        </div>

        <button
          style={styles.primaryButton}
          onClick={() => {
            setEditingId(null);
            setForm({
              name: "",
              description: "",
              members: [],
              teamLead: "",
            });
            setShowForm(true);
          }}
        >
          + Add Team
        </button>
      </div>

      {error && <div style={styles.error}>{error}</div>}

      {loading ? (
        <p>Loading teams...</p>
      ) : teams.length === 0 ? (
        <div style={styles.empty}>
          <h3>No teams found</h3>
          <p>Create your first team to get started.</p>
        </div>
      ) : (
        <div style={styles.grid}>
          {teams.map((team) => (
            <div key={team._id} style={styles.card}>
              <h3>{team.name}</h3>

              <p>{team.description || "No description"}</p>

              <p>
                <strong>Team Lead:</strong>{" "}
                {team.teamLead?.name || "Not assigned"}
              </p>

              <p>
                <strong>Members:</strong> {team.members?.length || 0}
              </p>

              <div style={styles.actions}>
                <button
                  style={styles.editButton}
                  onClick={() => editTeam(team)}
                >
                  Edit
                </button>

                <button
                  style={styles.deleteButton}
                  onClick={() => deleteTeam(team._id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div style={styles.overlay}>
          <form style={styles.form} onSubmit={handleSubmit}>
            <h2>{editingId ? "Edit Team" : "Create Team"}</h2>

            <label>Team Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              placeholder="Enter team name"
            />

            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Enter team description"
            />

            <label>Team Members</label>

            <div style={styles.memberList}>
              {employees.length === 0 ? (
                <p>No employee records available.</p>
              ) : (
                employees.map((employee) => (
                  <label key={employee._id} style={styles.memberOption}>
                    <input
                      type="checkbox"
                      checked={form.members.includes(employee._id)}
                      onChange={() => handleMemberChange(employee._id)}
                    />
                    {employee.name}
                  </label>
                ))
              )}
            </div>

            <label>Team Lead</label>
            <select
              value={form.teamLead}
              onChange={(e) =>
                setForm({ ...form, teamLead: e.target.value })
              }
            >
              <option value="">Select team lead</option>

              {employees
                .filter((employee) =>
                  form.members.includes(employee._id)
                )
                .map((employee) => (
                  <option key={employee._id} value={employee._id}>
                    {employee.name}
                  </option>
                ))}
            </select>

            <div style={styles.actions}>
              <button type="submit" style={styles.primaryButton}>
                {editingId ? "Update Team" : "Create Team"}
              </button>

              <button
                type="button"
                style={styles.cancelButton}
                onClick={resetForm}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    padding: "32px",
    maxWidth: "1200px",
    margin: "auto",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "30px",
  },
  primaryButton: {
    background: "#2563eb",
    color: "white",
    border: "none",
    padding: "11px 18px",
    borderRadius: "7px",
    cursor: "pointer",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "20px",
  },
  card: {
    padding: "22px",
    border: "1px solid #ddd",
    borderRadius: "10px",
    background: "white",
  },
  actions: {
    display: "flex",
    gap: "10px",
    marginTop: "18px",
  },
  editButton: {
    padding: "9px 15px",
    cursor: "pointer",
  },
  deleteButton: {
    padding: "9px 15px",
    color: "white",
    background: "#dc2626",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
  },
  empty: {
    textAlign: "center",
    padding: "50px",
    background: "#f8fafc",
    borderRadius: "10px",
  },
  error: {
    padding: "12px",
    background: "#fee2e2",
    color: "#991b1b",
    marginBottom: "20px",
    borderRadius: "7px",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.5)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
    padding: "20px",
  },
  form: {
    background: "white",
    padding: "28px",
    borderRadius: "12px",
    width: "100%",
    maxWidth: "500px",
    maxHeight: "90vh",
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  memberList: {
    maxHeight: "150px",
    overflowY: "auto",
    border: "1px solid #ddd",
    padding: "10px",
  },
  memberOption: {
    display: "flex",
    gap: "10px",
    marginBottom: "8px",
  },
  cancelButton: {
    padding: "10px 16px",
    cursor: "pointer",
  },
};