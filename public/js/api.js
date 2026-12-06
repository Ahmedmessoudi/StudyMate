// Client API REST léger pour StudyMate

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erreur serveur (${res.status})`);
  }
  return data;
}

export const api = {
  getUsers: () => request('/api/users'),
  getCategories: () => request('/api/categories'),
  searchTutors: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    return request(`/api/tutors?${qs.toString()}`);
  },
  getTutor: (id) => request(`/api/tutors/${encodeURIComponent(id)}`),
  updateTutorAvailability: (id, payload) =>
    request(`/api/tutors/${encodeURIComponent(id)}/availability`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getSessions: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    return request(`/api/sessions?${qs.toString()}`);
  },
  createSession: (payload) =>
    request('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getSession: (id) => request(`/api/sessions/${encodeURIComponent(id)}`),
  updateSession: (id, payload) =>
    request(`/api/sessions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createReview: (payload) =>
    request('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getRankings: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    return request(`/api/rankings?${qs.toString()}`);
  },
  getStudentRecommendations: (studentId, params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    return request(`/api/recommendations/student/${encodeURIComponent(studentId)}?${qs.toString()}`);
  },
  getTutorRecommendations: (tutorId) =>
    request(`/api/recommendations/tutor/${encodeURIComponent(tutorId)}`),
  getKpis: () => request('/api/kpis'),
};
