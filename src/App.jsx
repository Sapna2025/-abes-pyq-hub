
import { useState, useEffect } from "react";
import { supabase } from "./lib/supabase";
import AdminLogin from "./components/AdminLogin";
import AdminDashboard from "./components/AdminDashboard";
import StudentAuth from "./components/StudentAuth";
import StudentDashboard from "./components/StudentDashboard";
import {
  Search,
  BookOpen,
  GraduationCap,
  FileText,
  ArrowRight,
  Upload,
  Menu,
  X
} from "lucide-react";

import "./App.css";

function App() {
  const [adminUser, setAdminUser] = useState(null);
const [showAdminLogin, setShowAdminLogin] = useState(false);
 const [studentUser, setStudentUser] = useState(null);
const [showStudentAuth, setShowStudentAuth] = useState(false);
const [authChecking, setAuthChecking] = useState(true);
// Website visitor counter
const [totalVisits, setTotalVisits] = useState(null);
// Restore login session after page refresh
useEffect(() => {
  const restoreSession = async () => {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error("Session restoration error:", error.message);
        return;
      }

      const session = data.session;

      if (session?.user) {
        // Check whether this user is an admin
        const { data: adminData, error: adminError } = await supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (adminError) {
          console.error("Admin check error:", adminError.message);
        }

        if (adminData) {
          setAdminUser(session.user);
          setStudentUser(null);
        } else {
          setStudentUser(session.user);
          setAdminUser(null);
        }
      }
    } catch (error) {
      console.error("Authentication error:", error);
    } finally {
      setAuthChecking(false);
    }
  };

  restoreSession();

  // Listen for logout events
  const {
    data: { subscription }
  } = supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      setAdminUser(null);
      setStudentUser(null);
      setShowAdminLogin(false);
      setShowStudentAuth(false);
    }
  });

  return () => {
    subscription.unsubscribe();
  };
}, []);

useEffect(() => {
  const fetchPapers = async () => {
    const { data, error } = await supabase
      .from("question_papers")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching papers:", error.message);
    } else {
      setPapers(data || []);
    }

    setPapersLoading(false);
  };

  fetchPapers();
}, []);
// Fetch published notes
useEffect(() => {
  const fetchNotes = async () => {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching notes:", error.message);
    } else {
      setNotes(data || []);
    }

    setNotesLoading(false);
  };

  fetchNotes();
}, []);

// Fetch all active courses
useEffect(() => {
  const fetchCourses = async () => {
    const { data, error } = await supabase
      .from("courses")
      .select("course_code, course_name")
      .eq("is_active", true)
      .order("course_code");

    if (error) {
      console.error("Error fetching courses:", error.message);
    } else {
      setAvailableCourses(data || []);
    }
  };

  fetchCourses();
}, []);
// Track website visits and fetch total count
useEffect(() => {
  let isMounted = true;

  const trackVisit = async () => {
    const visitKey = "abes_pyq_hub_visit_counted";

    // Count only once per browser tab session
    if (!sessionStorage.getItem(visitKey)) {
      sessionStorage.setItem(visitKey, "true");

      const { error } = await supabase.rpc("register_site_visit");

      if (error) {
        console.error("Visitor tracking error:", error.message);
        sessionStorage.removeItem(visitKey);
      }
    }

    // Fetch total visitors
    const { data, error } = await supabase.rpc("get_site_visits");

    if (error) {
      console.error("Visitor count error:", error.message);
    } else if (isMounted) {
      setTotalVisits(data ?? 0);
    }
  };

  trackVisit();

  return () => {
    isMounted = false;
  };
}, []);

  const [search, setSearch] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("All");
  const [selectedSemester, setSelectedSemester] = useState("All");
  const [selectedAcademicYear, setSelectedAcademicYear] = useState("All");
  const [menuOpen, setMenuOpen] = useState(false);
  const [papers, setPapers] = useState([]);
const [papersLoading, setPapersLoading] = useState(true);
// Notes states
// Notes states
const [notes, setNotes] = useState([]);
const [notesLoading, setNotesLoading] = useState(true);
const [notesSearch, setNotesSearch] = useState("");
const [notesCourse, setNotesCourse] = useState("All");
const [notesSemester, setNotesSemester] = useState("All");

// Available courses
const [availableCourses, setAvailableCourses] = useState([]);
  const branches = availableCourses.map((course) => ({
  name: course.course_name,
  code: course.course_code
}));

  

  

const filteredPapers = papers.filter((paper) => {
  const matchesBranch =
    selectedBranch === "All" ||
    paper.branch === selectedBranch;

  const matchesSemester =
    selectedSemester === "All" ||
    Number(paper.semester) === Number(selectedSemester);

  const matchesAcademicYear =
    selectedAcademicYear === "All" ||
    paper.academic_year === selectedAcademicYear;

  const matchesSearch =
    paper.subject_name
      .toLowerCase()
      .includes(search.toLowerCase());

  return (
    matchesBranch &&
    matchesSemester &&
    matchesAcademicYear &&
    matchesSearch
  );
});


  // Filter study notes
const filteredNotes = notes.filter((note) => {
  const matchesCourse =
    notesCourse === "All" ||
    note.course_code === notesCourse;

  const matchesSemester =
    notesSemester === "All" ||
    Number(note.semester) === Number(notesSemester);

  const matchesSearch =
    note.note_title.toLowerCase().includes(notesSearch.toLowerCase()) ||
    note.subject_name.toLowerCase().includes(notesSearch.toLowerCase());

  return matchesCourse && matchesSemester && matchesSearch;
});
  const downloadPaper = async (filePath) => {
  const { data, error } = await supabase.storage
    .from("question-papers")
    .createSignedUrl(filePath, 60);

  if (error) {
    alert("Unable to download PDF: " + error.message);
    return;
  }

  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
};
// Download study notes
const downloadNotes = async (filePath) => {
  const { data, error } = await supabase.storage
    .from("study-notes")
    .createSignedUrl(filePath, 60);

  if (error) {
    alert("Unable to download notes: " + error.message);
    return;
  }

  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
};
  const selectBranch = (code) => {
    setSelectedBranch(code);
    document.getElementById("papers").scrollIntoView({
      behavior: "smooth"
    });
  };
  if (authChecking) {
  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      background: "#ffffff",
      fontSize: "18px",
      color: "#123b70"
    }}>
      Checking login session...
    </div>
  );
}
 if (adminUser) {
  return <AdminDashboard user={adminUser} />;
}

if (showAdminLogin) {
  return (
    <AdminLogin
      onLogin={(user) => {
        setAdminUser(user);
        setShowAdminLogin(false);
      }}
      onBack={() => setShowAdminLogin(false)}
    />
  );
}

if (studentUser) {
  return (
    <StudentDashboard
      user={studentUser}
      onLogout={async () => {
        const { error } = await supabase.auth.signOut();

        if (error) {
          alert("Logout failed: " + error.message);
          return;
        }

        setStudentUser(null);
      }}
    />
  );
}

if (showStudentAuth) {
  return (
    <StudentAuth
      onLogin={(user) => {
        setStudentUser(user);
        setShowStudentAuth(false);
      }}
      onBack={() => setShowStudentAuth(false)}
    />
  );
}
  return (
    <div className="website">

      {/* NAVBAR */}
      <nav className="navbar">
        <a href="#home" className="logo">
  <img src="/abes-logo.webp" alt="ABES Engineering College Logo" />
  <span>ABES PYQ HUB</span>
</a>

        <button
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>

       <div className={`nav-links ${menuOpen ? "active" : ""}`}>
  <a href="#home">Home</a>
  <a href="#branches">Branches</a>
  <a href="#papers">PYQs</a>
  <a href="#notes">Notes</a>
  <a href="#contribute">Contribute</a>

  <button onClick={() => setShowAdminLogin(true)}>
    Admin Login
  </button>
  <button onClick={() => setShowStudentAuth(true)}>
  Student Login
</button>
</div>
      </nav>

      {/* HERO */}
      <section className="hero" id="home">
        <div className="visitor-counter">
  <span>👥</span>

  <div>
    <strong>
      {totalVisits === null
        ? "Loading..."
        : totalVisits.toLocaleString("en-IN")}
    </strong>

    <p>Total Website Visits</p>
  </div>
</div>
        <div className="hero-content">

          <span className="tag">YOUR ACADEMIC RESOURCE</span>

          <h1>
            Find Your Previous Year
            <span> Question Papers</span>
          </h1>

          <p>
            All ABES Engineering College question papers
            organized in one place.
          </p>

          <div className="search-box">
            <Search size={22} />

            <input
              type="text"
              placeholder="Search subject name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <button onClick={() =>
              document.getElementById("papers").scrollIntoView({
                behavior: "smooth"
              })
            }>
              Search
            </button>
          </div>

          <div className="hero-note">
            <BookOpen size={17} />
            Study smarter. Prepare better.
          </div>

        </div>
      </section>

      {/* BRANCHES */}
      <section className="section" id="branches">

        <div className="section-heading">
          <span className="small-heading">EXPLORE</span>
          <h2>Browse by Branch</h2>
          <p>Select your branch to find question papers.</p>
        </div>

        <div className="branch-grid">

          {branches.map((branch) => (
            <div className="branch-card" key={branch.code}>

              <div className="branch-icon">
                <GraduationCap size={25} />
              </div>

              <h3>{branch.code}</h3>
              <p>{branch.name}</p>

              <button
                className="explore-btn"
                onClick={() => selectBranch(branch.code)}
              >
                Explore Papers <ArrowRight size={16} />
              </button>

            </div>
          ))}

        </div>
      </section>

      {/* QUESTION PAPERS */}
      <section className="section papers-section" id="papers">

        <div className="section-heading">
          <span className="small-heading">STUDY MATERIAL</span>
          <h2>Find Question Papers</h2>
          <p>Filter papers according to your academic requirements.</p>
        </div>

        {/* FILTERS */}
        <div className="filter-container">

          <div className="filter-group">
            <label>Branch</label>

            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
            >
              <option value="All">All Branches</option>

              {branches.map((branch) => (
                <option key={branch.code} value={branch.code}>
                  {branch.code}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>Semester</label>

            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
            >
              <option value="All">All Semesters</option>

              {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                <option key={sem} value={String(sem)}>
                  Semester {sem}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-group">
  <label>Academic Year</label>

  <select
    value={selectedAcademicYear}
    onChange={(e) => setSelectedAcademicYear(e.target.value)}
  >
    <option value="All">All Academic Years</option>

    {Array.from({ length: 10 }, (_, index) => {
      const startYear = 2025 + index;
      const year = `${startYear}-${startYear + 1}`;

      return (
        <option key={year} value={year}>
          {year}
        </option>
      );
    })}
  </select>
</div>

          <button
            className="reset-btn"
            onClick={() => {
              setSelectedBranch("All");
              setSelectedSemester("All");
              setSelectedAcademicYear("All");
              setSearch("");
            }}
          >
            Reset Filters
          </button>

        </div>

        {/* PAPER LIST */}
        <div className="papers-list">

{papersLoading ? (
  <p>Loading question papers...</p>
) : filteredPapers.length > 0 ? (
            filteredPapers.map((paper, index) => (

              <div className="paper-card" key={index}>

                <div className="pdf-icon">
                  <FileText size={25} />
                </div>

                <div className="paper-info">
  <h3>{paper.subject_name}</h3>

  <p>
    {paper.branch} • Semester {paper.semester}
  </p>

  <span className="demo-label">
    {paper.academic_year} • {paper.exam_type}
  </span>
</div>

<button
  className="download-btn"
  onClick={() => downloadPaper(paper.pdf_path)}
>
  <FileText size={18} />
  Download PDF
</button>

              </div>

            ))

          ) : (

            <div className="no-results">
              <FileText size={35} />
              <h3>No papers found</h3>
              <p>Try changing your branch, semester or search.</p>
            </div>

          )}

        </div>

      </section>
      
      {/* STUDY NOTES SECTION */}
      <section className="section" id="notes">

        <div className="section-heading">
          <span className="small-heading">LEARN AND REVISE</span>
          <h2>Study Notes</h2>
          <p>Find subject-wise notes prepared for your semester.</p>
        </div>

        {/* NOTES SEARCH */}
        <div className="search-box">
          <Search size={22} />

          <input
            type="text"
            placeholder="Search notes or subject..."
            value={notesSearch}
            onChange={(e) => setNotesSearch(e.target.value)}
          />
        </div>

        {/* NOTES FILTERS */}
        <div className="filter-container">

          <div className="filter-group">
            <label>Course</label>

            <select
              value={notesCourse}
              onChange={(e) => setNotesCourse(e.target.value)}
            >
              <option value="All">All Courses</option>

              {availableCourses.map((course) => (
  <option
    key={course.course_code}
    value={course.course_code}
  >
    {course.course_code} - {course.course_name}
  </option>
))}
            </select>
          </div>

          <div className="filter-group">
            <label>Semester</label>

            <select
              value={notesSemester}
              onChange={(e) => setNotesSemester(e.target.value)}
            >
              <option value="All">All Semesters</option>

              {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                <option key={sem} value={String(sem)}>
                  Semester {sem}
                </option>
              ))}
            </select>
          </div>

          <button
            className="reset-btn"
            onClick={() => {
              setNotesCourse("All");
              setNotesSemester("All");
              setNotesSearch("");
            }}
          >
            Reset Filters
          </button>

        </div>

        {/* NOTES LIST */}
        <div className="papers-list">

          {notesLoading ? (
            <p>Loading study notes...</p>
          ) : filteredNotes.length > 0 ? (

            filteredNotes.map((note) => (

              <div className="paper-card" key={note.id}>

                <div className="pdf-icon">
                  <FileText size={25} />
                </div>

                <div className="paper-info">

                  <h3>{note.note_title}</h3>

                  <p>
  {note.subject_name}
</p>

<p>
  {availableCourses.find(
    (course) => course.course_code === note.course_code
  )?.course_name || note.course_code}
  {" "}• Semester {note.semester}
</p>

                  {note.subject_code && (
                    <span className="demo-label">
                      Subject Code: {note.subject_code}
                    </span>
                  )}

                  {note.description && (
                    <p>{note.description}</p>
                  )}

                </div>

                <button
                  className="download-btn"
                  onClick={() => downloadNotes(note.pdf_path)}
                >
                  <FileText size={18} />
                  Download Notes
                </button>

              </div>

            ))

          ) : (

            <div className="no-results">
              <FileText size={35} />
              <h3>No notes found</h3>
              <p>
                Try changing your course, semester or search.
              </p>
            </div>

          )}

        </div>

      </section>


      {/* CONTRIBUTE */}
      <section className="contribute" id="contribute">

        <div>
          <span className="small-heading">HELP YOUR COMMUNITY</span>
          <h2>Have a Question Paper?</h2>

          <p>
            Help other ABES students by contributing
            your previous year question papers.
          </p>
        </div>

        <button
  className="contribute-btn"
  onClick={() => setShowStudentAuth(true)}
>
  <Upload size={18} />
  Contribute Paper
</button>

      </section>

      {/* FOOTER */}
      <footer>
        <h3>ABES PYQ HUB</h3>
        <p>A student resource for ABES Engineering College.</p>
        <p>© 2026 ABES PYQ Hub. Independent student initiative.</p>
      </footer>

    </div>
  );
}

export default App;
