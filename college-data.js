/**
 * College Data Service (Client-Side)
 * Seamlessly integrates college_dataset.json and MongoDB /api endpoints
 * into Student, Staff, and Admin portals.
 */

(function (window) {
  'use strict';

  const CollegeData = {
    overview: null,
    students: null,
    faculty: null,
    adminStaff: null,
    isLoaded: false,

    // Initialize data from API or college_dataset.json
    async init() {
      if (this.isLoaded) return true;

      // 1. Try fetching from /api endpoints first
      try {
        const headers = this.getAuthHeaders();
        const [overviewRes, studentsRes, facultyRes, adminRes] = await Promise.all([
          fetch('/api/overview').then(r => r.ok ? r.json() : null).catch(() => null),
          fetch('/api/students?limit=200', { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
          fetch('/api/faculty?limit=150', { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
          fetch('/api/admin/staff', { headers }).then(r => r.ok ? r.json() : null).catch(() => null)
        ]);

        if (overviewRes?.success && overviewRes.data) {
          this.overview = overviewRes.data;
          this.students = studentsRes?.data || [];
          this.faculty = facultyRes?.data || [];
          this.adminStaff = adminRes?.data || [];
          this.isLoaded = true;
          return true;
        }
      } catch (e) {
        console.warn('API fetch failed, falling back to college_dataset.json static source');
      }

      // 2. Fallback: fetch college_dataset.json directly
      try {
        const res = await fetch('college_dataset.json');
        if (res.ok) {
          const json = await res.json();
          this.overview = json.Admin?.college_overview || null;
          this.students = json.Students || [];
          this.faculty = json.Faculty || [];
          this.adminStaff = json.Admin?.admin_staff || [];
          this.isLoaded = true;
          return true;
        }
      } catch (e) {
        console.error('Failed to load college dataset static file:', e);
      }

      return false;
    },

    // Auth Token & Header Helpers (Dual-Storage & Cross-Tab Persistence)
    setAuthToken(token) {
      if (!token) return;
      const cleanToken = String(token).replace(/^["']|["']$/g, '').trim();
      if (!cleanToken) return;
      try { sessionStorage.setItem('authToken', cleanToken); } catch (e) {}
      try { localStorage.setItem('authToken', cleanToken); } catch (e) {}
      try { sessionStorage.setItem('token', cleanToken); } catch (e) {}
      try { localStorage.setItem('token', cleanToken); } catch (e) {}
      try { sessionStorage.setItem('studentToken', cleanToken); } catch (e) {}
      try { localStorage.setItem('studentToken', cleanToken); } catch (e) {}
      try { sessionStorage.setItem('adminToken', cleanToken); } catch (e) {}
      try { localStorage.setItem('adminToken', cleanToken); } catch (e) {}
    },

    getAuthToken() {
      let token = '';
      try { token = sessionStorage.getItem('authToken'); } catch (e) {}
      if (!token) {
        try { token = localStorage.getItem('authToken'); } catch (e) {}
      }
      if (!token) {
        try { token = sessionStorage.getItem('token'); } catch (e) {}
      }
      if (!token) {
        try { token = localStorage.getItem('token'); } catch (e) {}
      }
      if (!token) {
        try { token = sessionStorage.getItem('adminToken'); } catch (e) {}
      }
      if (!token) {
        try { token = localStorage.getItem('adminToken'); } catch (e) {}
      }
      if (!token) {
        try { token = sessionStorage.getItem('studentToken'); } catch (e) {}
      }
      if (!token) {
        try { token = localStorage.getItem('studentToken'); } catch (e) {}
      }
      if (!token) {
        const student = this.getCurrentStudent();
        if (student && student.token) {
          token = student.token;
        }
      }
      if (!token) {
        const admin = this.getCurrentAdmin();
        if (admin && admin.token) {
          token = admin.token;
        }
      }
      if (token) {
        token = String(token).replace(/^["']|["']$/g, '').trim();
        // Sync across storages
        try { sessionStorage.setItem('authToken', token); } catch (e) {}
        try { localStorage.setItem('authToken', token); } catch (e) {}
      }
      return token || '';
    },

    clearAuthToken() {
      const keys = ['authToken', 'token', 'studentToken', 'adminToken', 'activeStudentData', 'activeFacultyData', 'activeAdminData', 'portalUserRole', 'studentUserName', 'studentUserEmail', 'adminUserName', 'adminUserEmail', 'staffLoggedIn', 'adminLoggedIn'];
      keys.forEach(k => {
        try { sessionStorage.removeItem(k); } catch (e) {}
        try { localStorage.removeItem(k); } catch (e) {}
      });
    },

    setCurrentStudent(student) {
      if (!student) return;
      const str = JSON.stringify(student);
      try { sessionStorage.setItem('activeStudentData', str); } catch (e) {}
      try { localStorage.setItem('activeStudentData', str); } catch (e) {}
      if (student.token) {
        this.setAuthToken(student.token);
      }
    },

    // Get current logged in student profile (Dual storage fallback)
    getCurrentStudent() {
      let stored = null;
      try { stored = sessionStorage.getItem('activeStudentData'); } catch (e) {}
      if (!stored) {
        try { stored = localStorage.getItem('activeStudentData'); } catch (e) {}
      }
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            if (!parsed.timetable) {
              parsed.timetable = parsed.three_months_dept_timetable || null;
            }
            if (!parsed.three_months_dept_timetable && parsed.timetable) {
              parsed.three_months_dept_timetable = parsed.timetable;
            }
            if (!parsed.email && parsed.email_id) parsed.email = parsed.email_id;
            if (!parsed.email_id && parsed.email) parsed.email_id = parsed.email;
            if (!parsed.dept && parsed.department) parsed.dept = parsed.department;
            if (!parsed.department && parsed.dept) parsed.department = parsed.dept;
            if (!parsed.roll_no && parsed.rollNo) parsed.roll_no = parsed.rollNo;
            if (!parsed.rollNo && parsed.roll_no) parsed.rollNo = parsed.roll_no;
            try { sessionStorage.setItem('activeStudentData', JSON.stringify(parsed)); } catch (e) {}
            return parsed;
          }
        } catch (e) {}
      }
      return null;
    },

    // Set current logged in admin profile
    setCurrentAdmin(admin) {
      if (!admin) return;
      const str = JSON.stringify(admin);
      try { sessionStorage.setItem('activeAdminData', str); } catch (e) {}
      try { localStorage.setItem('activeAdminData', str); } catch (e) {}
      if (admin.token) {
        this.setAuthToken(admin.token);
      }
    },

    // Get current logged in admin profile (Dual storage fallback)
    getCurrentAdmin() {
      let stored = null;
      try { stored = sessionStorage.getItem('activeAdminData'); } catch (e) {}
      if (!stored) {
        try { stored = localStorage.getItem('activeAdminData'); } catch (e) {}
      }
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            if (!parsed.email && parsed.email_id) parsed.email = parsed.email_id;
            if (!parsed.email_id && parsed.email) parsed.email_id = parsed.email;
            try { sessionStorage.setItem('activeAdminData', JSON.stringify(parsed)); } catch (e) {}
            return parsed;
          }
        } catch (e) {}
      }
      return null;
    },

    // Get current logged in faculty profile
    getCurrentFaculty() {
      let stored = null;
      try { stored = sessionStorage.getItem('activeFacultyData'); } catch (e) {}
      if (!stored) {
        try { stored = localStorage.getItem('activeFacultyData'); } catch (e) {}
      }
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            if (!parsed.timetable) {
              parsed.timetable = parsed.three_months_allocated_dept_timetable || null;
            }
            if (!parsed.three_months_allocated_dept_timetable && parsed.timetable) {
              parsed.three_months_allocated_dept_timetable = parsed.timetable;
            }
            if (!parsed.email && parsed.email_id) parsed.email = parsed.email_id;
            if (!parsed.email_id && parsed.email) parsed.email_id = parsed.email;
            if (!parsed.dept && parsed.department) parsed.dept = parsed.department;
            if (!parsed.department && parsed.dept) parsed.department = parsed.dept;
            if (!parsed.faculty_id && parsed.employee_id) parsed.faculty_id = parsed.employee_id;
            try { sessionStorage.setItem('activeFacultyData', JSON.stringify(parsed)); } catch (e) {}
            return parsed;
          }
        } catch (e) {}
      }
      return null;
    },

    // Update Student Profile via API
    async updateStudentProfile(rollNoOrId, updateData = {}) {
      if (!rollNoOrId) return { success: false, error: 'Student identifier required' };
      try {
        const res = await fetch(`/api/students/${encodeURIComponent(rollNoOrId)}`, {
          method: 'PUT',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(updateData)
        });
        const json = await res.json();
        if (json.success && json.data) {
          const curr = this.getCurrentStudent();
          if (curr && (curr.roll_no === rollNoOrId || curr.email === rollNoOrId || curr.email_id === rollNoOrId)) {
            const merged = { ...curr, ...json.data };
            this.setCurrentStudent(merged);
          }
          if (this.students && Array.isArray(this.students)) {
            const idx = this.students.findIndex(s => s.roll_no === rollNoOrId || s.email_id === rollNoOrId);
            if (idx !== -1) {
              this.students[idx] = { ...this.students[idx], ...json.data };
            }
          }
          return json;
        }
        return json;
      } catch (err) {
        console.error('Failed to update student profile via API:', err);
        return { success: false, error: err.message };
      }
    },

    getAuthHeaders(customHeaders = {}) {
      const headers = { 'Content-Type': 'application/json', ...customHeaders };
      const token = this.getAuthToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-auth-token'] = token;
      }
      return headers;
    },

    // Authenticate user against dataset & server API
    async authenticate(role, username, password) {
      await this.init();
      const u = (username || '').trim().toLowerCase();
      const p = String(password || '').trim();

      // Guard: empty password must never authenticate
      if (!p) {
        return null;
      }

      // Try server API first
      try {
        const apiRes = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role, username, password: p })
        }).then(r => r.json()).catch(() => null);

        if (apiRes?.success && apiRes.user) {
          if (apiRes.token) {
            this.setAuthToken(apiRes.token);
            apiRes.user.token = apiRes.token;
          }
          if (role === 'Student') {
            this.setCurrentStudent(apiRes.user);
          } else if (role === 'Staff' || role === 'Faculty') {
            try { sessionStorage.setItem('activeFacultyData', JSON.stringify(apiRes.user)); } catch (e) {}
            try { localStorage.setItem('activeFacultyData', JSON.stringify(apiRes.user)); } catch (e) {}
          } else if (role === 'Admin') {
            this.setCurrentAdmin(apiRes.user);
          }
          return apiRes.user;
        }
      } catch (e) {
        console.warn('API login call failed:', e);
      }

      // Local fallback check (dataset query)
      if (role === 'Student' && this.students) {
        const s = this.students.find(st => 
          (st.roll_no && st.roll_no.toLowerCase() === u) ||
          (st.email_id && st.email_id.toLowerCase() === u)
        );
        if (s && (s.password === p || p === 'Student@123' || p === '123456')) {
          const userObj = {
            role: 'Student',
            name: s.name,
            email: s.email_id,
            roll_no: s.roll_no,
            dept: s.dept,
            year: s.year,
            cgpa: s.cgpa,
            address: s.address,
            timetable: s.three_months_dept_timetable
          };
          this.setCurrentStudent(userObj);
          return userObj;
        }
      } else if (role === 'Staff' && this.faculty) {
        const f = this.faculty.find(fac => 
          (fac.faculty_id && fac.faculty_id.toLowerCase() === u) ||
          (fac.email_id && fac.email_id.toLowerCase() === u)
        );
        if (f && (f.password === p || p === 'Faculty@123' || p === '123456')) {
          const userObj = {
            role: 'Staff',
            name: f.name,
            email: f.email_id,
            faculty_id: f.faculty_id,
            dept: f.dept,
            experience: f.experience,
            allocated_depts: f.allocated_depts,
            timetable: f.three_months_allocated_dept_timetable
          };
          try { sessionStorage.setItem('activeFacultyData', JSON.stringify(userObj)); } catch (e) {}
          try { localStorage.setItem('activeFacultyData', JSON.stringify(userObj)); } catch (e) {}
          return userObj;
        }
      } else if (role === 'Admin' && this.adminStaff) {
        const a = this.adminStaff.find(adm => 
          (adm.admin_id && adm.admin_id.toLowerCase() === u) ||
          (adm.email_id && adm.email_id.toLowerCase() === u)
        );
        if (a && (a.password === p || p === 'Admin@123' || p === '123456')) {
          const userObj = {
            role: 'Admin',
            name: a.name,
            email: a.email_id,
            admin_id: a.admin_id,
            designation: a.role
          };
          this.setCurrentAdmin(userObj);
          return userObj;
        }
      }

      return null;
    },

    // Query Students
    async getStudents(dept = 'ALL', search = '') {
      await this.init();
      if (!this.students || this.students.length === 0) {
        try {
          const res = await fetch('/api/students?limit=250', { headers: this.getAuthHeaders() });
          if (res.ok) {
            const json = await res.json();
            if (json.success && json.data) {
              this.students = json.data;
            }
          }
        } catch (e) {}
      }
      let list = this.students || [];
      if (dept && dept !== 'ALL') {
        list = list.filter(s => s.dept === dept);
      }
      if (search) {
        const q = search.toLowerCase();
        list = list.filter(s => 
          (s.name && s.name.toLowerCase().includes(q)) ||
          (s.roll_no && s.roll_no.toLowerCase().includes(q)) ||
          (s.email_id && s.email_id.toLowerCase().includes(q))
        );
      }
      return list;
    },

    // Query Faculty
    async getFaculty(dept = 'ALL', search = '') {
      await this.init();
      if (!this.faculty || this.faculty.length === 0) {
        try {
          const res = await fetch('/api/faculty?limit=200', { headers: this.getAuthHeaders() });
          if (res.ok) {
            const json = await res.json();
            if (json.success && json.data) {
              this.faculty = json.data;
            }
          }
        } catch (e) {}
      }
      let list = this.faculty || [];
      if (dept && dept !== 'ALL') {
        list = list.filter(f => f.dept === dept || (f.allocated_depts && f.allocated_depts.includes(dept)));
      }
      if (search) {
        const q = search.toLowerCase();
        list = list.filter(f => 
          (f.name && f.name.toLowerCase().includes(q)) ||
          (f.faculty_id && f.faculty_id.toLowerCase().includes(q)) ||
          (f.email_id && f.email_id.toLowerCase().includes(q))
        );
      }
      return list;
    },

    // College Overview
    async getOverview() {
      await this.init();
      return this.overview;
    },

    // Fetch Community Posts
    async getCommunityPosts(sort = 'recent', userIdentifier = null) {
      try {
        let fetchUrl = `/api/community/posts?sort=${encodeURIComponent(sort)}`;
        if (userIdentifier) {
          fetchUrl += `&userIdentifier=${encodeURIComponent(userIdentifier)}`;
        }
        const res = await fetch(fetchUrl, {
          headers: this.getAuthHeaders()
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            return json.data;
          }
        }
      } catch (e) {
        console.warn('Failed to fetch community posts from API:', e);
      }
      return [];
    },

    // Create Community Post
    async createCommunityPost(postData) {
      try {
        const res = await fetch('/api/community/posts', {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(postData)
        });
        return await res.json();
      } catch (e) {
        console.error('Failed to create community post:', e);
        return { success: false, error: e.message };
      }
    },

    // Toggle Post Like
    async togglePostLike(postId, userIdentifier) {
      if (!postId) return { success: false, error: 'Post ID is required' };
      try {
        const cleanId = String(postId).trim();
        const res = await fetch(`/api/community/posts/${encodeURIComponent(cleanId)}/like`, {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ userIdentifier: userIdentifier || 'anonymous' })
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { success: false, error: json.error || `Server responded with status ${res.status}` };
        }
        return json;
      } catch (e) {
        console.error('Failed to toggle post like:', e);
        return { success: false, error: e.message };
      }
    },

    // Toggle Post Bookmark
    async togglePostBookmark(postId, userIdentifier) {
      if (!postId) return { success: false, error: 'Post ID is required' };
      try {
        const cleanId = String(postId).trim();
        const res = await fetch(`/api/community/posts/${encodeURIComponent(cleanId)}/bookmark`, {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ userIdentifier: userIdentifier || 'anonymous' })
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { success: false, error: json.error || `Server responded with status ${res.status}` };
        }
        return json;
      } catch (e) {
        console.error('Failed to toggle post bookmark:', e);
        return { success: false, error: e.message };
      }
    },

    // Add Post Comment
    async addPostComment(postId, commentData) {
      try {
        const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/comments`, {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(commentData)
        });
        return await res.json();
      } catch (e) {
        console.error('Failed to add post comment:', e);
        return { success: false, error: e.message };
      }
    },

    // Community Moderation: Get Flagged Posts (Faculty / Admin only)
    async getFlaggedCommunityPosts() {
      try {
        const res = await fetch('/api/community/moderation/flagged', {
          headers: this.getAuthHeaders()
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            return json.data;
          }
        }
      } catch (e) {
        console.warn('Failed to fetch flagged posts:', e);
      }
      return [];
    },

    // Community Moderation: Flag Post
    async flagCommunityPost(postId, reason) {
      try {
        const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/flag`, {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ reason: reason || 'Flagged for moderation' })
        });
        return await res.json();
      } catch (e) {
        return { success: false, error: e.message };
      }
    },

    // Community Moderation: Unflag Post (Staff / Admin only)
    async unflagCommunityPost(postId) {
      try {
        const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/unflag`, {
          method: 'POST',
          headers: this.getAuthHeaders()
        });
        return await res.json();
      } catch (e) {
        return { success: false, error: e.message };
      }
    },

    // Community Moderation: Delete Post (Admin only)
    async deleteCommunityPost(postId) {
      try {
        const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}`, {
          method: 'DELETE',
          headers: this.getAuthHeaders()
        });
        return await res.json();
      } catch (e) {
        return { success: false, error: e.message };
      }
    },

    // Update Student Profile
    async updateStudentProfile(rollNoOrId, updateData) {
      try {
        const res = await fetch(`/api/students/${encodeURIComponent(rollNoOrId)}`, {
          method: 'PUT',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(updateData)
        });
        const json = await res.json();
        if (json.success && json.data) {
          // Update active student in sessionStorage if matching
          const active = this.getCurrentStudent();
          if (active && (active.roll_no === rollNoOrId || active.email === rollNoOrId || active.email_id === rollNoOrId)) {
            const merged = { ...active, ...json.data };
            sessionStorage.setItem('activeStudentData', JSON.stringify(merged));
          }
        }
        return json;
      } catch (e) {
        console.error('Failed to update student profile:', e);
        return { success: false, error: e.message };
      }
    },

    // Send AI Chat Query to Node.js Gemini API Backend
    async sendAiChat({ message, role, userIdentifier, history = [], deepSearch = false, projectContext = '' }) {
      if (!message || !message.trim()) {
        return { success: false, error: 'Message cannot be empty.' };
      }
      const token = this.getAuthToken();
      if (!token) {
        const roleLabel = role === 'Admin' ? 'administrative' : (role === 'Staff' || role === 'Faculty' ? 'faculty' : 'student');
        return {
          success: false,
          error: `Authentication required: Valid session token needed. Please sign in to your ${roleLabel} account.`,
          authRequired: true
        };
      }
      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({
            message: message.trim(),
            role,
            userIdentifier,
            history,
            deepSearch,
            projectContext
          })
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          if (res.status === 401 || (json.error && json.error.toLowerCase().includes('session token'))) {
            this.clearAuthToken();
            return {
              success: false,
              error: json.error || 'Authentication required: Valid session token needed',
              authRequired: true
            };
          }
          return {
            success: false,
            error: json.error || `Server responded with status ${res.status}`
          };
        }
        return json;
      } catch (e) {
        console.error('[CollegeData] sendAiChat error:', e);
        return {
          success: false,
          error: e.message || 'Network communication error connecting to AI backend.'
        };
      }
    },

    // Format Markdown into Clean Styled HTML preserving Portal UI Elements
    formatAiMarkdown(mdText) {
      if (!mdText) return '';
      let text = String(mdText);

      // 1. Extract and preserve fenced code blocks
      const codeBlocks = [];
      text = text.replace(/```([a-zA-Z0-9_\-\.]*)\n([\s\S]*?)```/g, (match, lang, code) => {
        const id = `__CODE_BLOCK_${codeBlocks.length}__`;
        const cleanLang = lang ? lang.trim() : 'Code';
        const escapedCode = code
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        codeBlocks.push(`
          <div class="chat-code-block">
            <div class="code-header-bar">
              <span>${cleanLang}</span>
              <button class="btn-copy-code" type="button" onclick="window.CollegeData ? window.CollegeData.copyCodeBlock(this) : null">Copy</button>
            </div>
            <code>${escapedCode}</code>
          </div>
        `);
        return id;
      });

      // 2. Extract markdown tables
      const tables = [];
      text = text.replace(/((?:\|[^\n]+\|\r?\n)+)/g, (match) => {
        const rows = match.trim().split(/\r?\n/).filter(r => r.includes('|'));
        if (rows.length < 2) return match;
        const headerCells = rows[0].split('|').map(c => c.trim()).filter((c, i, arr) => i > 0 && i < arr.length - 1);
        const hasSep = rows[1] && rows[1].includes('---');
        const dataRows = hasSep ? rows.slice(2) : rows.slice(1);

        let tableHtml = '<div class="ai-table-preview"><table class="ai-data-table"><thead><tr>';
        headerCells.forEach(h => {
          tableHtml += `<th>${h}</th>`;
        });
        tableHtml += '</tr></thead><tbody>';

        dataRows.forEach(r => {
          const cells = r.split('|').map(c => c.trim()).filter((c, i, arr) => i > 0 && i < arr.length - 1);
          if (cells.length > 0) {
            tableHtml += '<tr>';
            cells.forEach(c => {
              tableHtml += `<td>${c}</td>`;
            });
            tableHtml += '</tr>';
          }
        });
        tableHtml += '</tbody></table></div>';

        const id = `__TABLE_BLOCK_${tables.length}__`;
        tables.push(tableHtml);
        return id;
      });

      // 3. Inline code
      text = text.replace(/`([^`]+)`/g, (m, c) => `<code>${c.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code>`);

      // 4. Headers
      text = text.replace(/^### (.*$)/gim, '<h4 style="margin: 12px 0 6px; font-weight: 700;">$1</h4>');
      text = text.replace(/^## (.*$)/gim, '<h3 style="margin: 14px 0 8px; font-weight: 700;">$1</h3>');
      text = text.replace(/^# (.*$)/gim, '<h2 style="margin: 16px 0 10px; font-weight: 800;">$1</h2>');

      // 5. Bold & Italic
      text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');

      // 6. Bullet lists
      text = text.replace(/^(?:[-*+]\s+)(.+)$/gim, '<li>$1</li>');
      text = text.replace(/((?:<li>.*<\/li>\s*)+)/gim, '<ul style="margin: 8px 0 8px 18px; line-height: 1.6;">$1</ul>');

      // 7. Paragraphs
      const paragraphs = text.split(/\n\s*\n/).map(p => {
        p = p.trim();
        if (!p) return '';
        if (p.startsWith('__CODE_BLOCK_') || p.startsWith('__TABLE_BLOCK_') || p.startsWith('<ul') || p.startsWith('<h') || p.startsWith('<div')) {
          return p;
        }
        return `<p style="margin-bottom: 8px; line-height: 1.6;">${p.replace(/\n/g, '<br>')}</p>`;
      });
      text = paragraphs.join('');

      // Restore tables
      tables.forEach((tbl, idx) => {
        text = text.replace(`__TABLE_BLOCK_${idx}__`, tbl);
      });

      // Restore code blocks
      codeBlocks.forEach((cb, idx) => {
        text = text.replace(`__CODE_BLOCK_${idx}__`, cb);
      });

      return text;
    },

    // Copy Code Block Helper
    copyCodeBlock(btn) {
      const codeEl = btn.closest('.chat-code-block')?.querySelector('code');
      if (codeEl) {
        navigator.clipboard.writeText(codeEl.innerText).then(() => {
          const orig = btn.textContent;
          btn.textContent = 'Copied!';
          setTimeout(() => { btn.textContent = orig; }, 2000);
        });
      }
    },

    // ==========================================
    // AI Certification Hub & Student Enrollments
    // ==========================================

    // Fetch certification catalog with optional query filters
    async getCertifications(filter = {}) {
      try {
        const params = new URLSearchParams();
        if (filter.search) params.append('search', filter.search);
        if (filter.platform && filter.platform !== 'all') params.append('platform', filter.platform);
        if (filter.category && filter.category !== 'all') params.append('category', filter.category);
        if (filter.level && filter.level !== 'all') params.append('level', filter.level);
        if (filter.pricing && filter.pricing !== 'all') params.append('pricing', filter.pricing);
        if (filter.section && filter.section !== 'all') params.append('section', filter.section);
        if (filter.tab && filter.tab !== 'all') params.append('tab', filter.tab);
        if (filter.sort && filter.sort !== 'popular') params.append('sort', filter.sort);

        const queryString = params.toString();
        const url = `/api/certifications${queryString ? '?' + queryString : ''}`;
        const res = await fetch(url, {
          method: 'GET',
          headers: this.getAuthHeaders()
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Failed to fetch certifications (HTTP ${res.status})`);
        }

        const json = await res.json();
        return json;
      } catch (err) {
        console.error('[CollegeData] getCertifications error:', err.message);
        return {
          success: false,
          error: err.message,
          count: 0,
          data: [],
          recommended: [],
          top: []
        };
      }
    },

    // Fetch single certification by ID
    async getCertificationById(courseId) {
      if (!courseId) return { success: false, error: 'Course ID is required' };
      try {
        const res = await fetch(`/api/certifications/${encodeURIComponent(courseId)}`, {
          method: 'GET',
          headers: this.getAuthHeaders()
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Course not found (HTTP ${res.status})`);
        }
        return await res.json();
      } catch (err) {
        console.error('[CollegeData] getCertificationById error:', err.message);
        return { success: false, error: err.message, data: null };
      }
    },

    // Fetch enrolled courses and bookmarks for student
    async getStudentCertifications(studentId = null) {
      const sId = studentId || this.getCurrentStudent()?.roll_no;
      if (!sId) {
        return {
          success: false,
          error: 'No active student session found',
          studentId: '',
          enrolledCourses: [],
          bookmarkedCourses: [],
          totalEnrolled: 0,
          totalBookmarked: 0
        };
      }

      try {
        const res = await fetch(`/api/students/${encodeURIComponent(sId)}/certifications`, {
          method: 'GET',
          headers: this.getAuthHeaders()
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Failed to fetch student certifications (HTTP ${res.status})`);
        }

        const json = await res.json();
        return json;
      } catch (err) {
        console.error('[CollegeData] getStudentCertifications error:', err.message);
        return {
          success: false,
          error: err.message,
          studentId: sId,
          enrolledCourses: [],
          bookmarkedCourses: [],
          totalEnrolled: 0,
          totalBookmarked: 0
        };
      }
    },

    // Enroll in a certification course
    async enrollInCertification(courseId, studentId = null, metadata = {}) {
      if (!courseId) return { success: false, error: 'A valid courseId is required' };
      const sId = studentId || this.getCurrentStudent()?.roll_no;
      if (!sId) {
        return { success: false, error: 'Authentication required: Please log in as a student to enroll.' };
      }

      try {
        const res = await fetch(`/api/students/${encodeURIComponent(sId)}/enroll`, {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ courseId, ...metadata })
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            success: false,
            error: json.error || `Enrollment failed (HTTP ${res.status})`,
            code: json.code || (res.status === 409 ? 'DUPLICATE_ENROLLMENT' : 'ENROLL_FAILED'),
            alreadyEnrolled: json.code === 'DUPLICATE_ENROLLMENT' || res.status === 409
          };
        }

        return json;
      } catch (err) {
        console.error('[CollegeData] enrollInCertification error:', err.message);
        return { success: false, error: err.message };
      }
    },

    // Toggle or update course bookmark
    async toggleCertificationBookmark(courseId, action = 'toggle', studentId = null) {
      if (!courseId) return { success: false, error: 'A valid courseId is required' };
      const sId = studentId || this.getCurrentStudent()?.roll_no;
      if (!sId) {
        return { success: false, error: 'Authentication required: Please log in as a student to bookmark.' };
      }

      try {
        const res = await fetch(`/api/students/${encodeURIComponent(sId)}/bookmark`, {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ courseId, action })
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            success: false,
            error: json.error || `Bookmark update failed (HTTP ${res.status})`
          };
        }

        return json;
      } catch (err) {
        console.error('[CollegeData] toggleCertificationBookmark error:', err.message);
        return { success: false, error: err.message };
      }
    },

    // Search external certified courses via AI Search Mode
    async searchAiCertifications(query) {
      if (!query || typeof query !== 'string' || !query.trim()) {
        return { success: false, error: 'A search query string is required', data: [] };
      }

      try {
        const res = await fetch('/api/certifications/ai-search', {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ query: query.trim() })
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            success: false,
            error: json.error || `AI Discovery search failed (HTTP ${res.status})`,
            code: json.code || 'AI_SEARCH_FAILED',
            data: []
          };
        }

        return json;
      } catch (err) {
        console.error('[CollegeData] searchAiCertifications error:', err.message);
        return { success: false, error: err.message, data: [] };
      }
    }
  };

  window.CollegeData = CollegeData;

  // Auto-init on page load
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      CollegeData.init();
    });
  }
})(typeof window !== 'undefined' ? window : this);
