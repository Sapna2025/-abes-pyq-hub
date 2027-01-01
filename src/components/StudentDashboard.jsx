
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  GraduationCap,
  Upload,
  FileText,
  LogOut,
  Clock,
  CheckCircle,
  XCircle,
  BookOpen
} from "lucide-react";

function StudentDashboard({ user, onLogout }) {
  const [courses, setCourses] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  const [studentName, setStudentName] = useState(
    user.user_metadata?.full_name || ""
  );
  const [courseCode, setCourseCode] = useState("");
  const [semester, setSemester] = useState("1");
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [examType, setExamType] = useState("End Semester");
  const [pdfFile, setPdfFile] = useState(null);

  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetchCourses();
    fetchSubmissions();
  }, []);

  const fetchCourses = async () => {
    const { data, error } = await supabase
      .from("courses")
      .select("course_code, course_name")
      .eq("is_active", true)
      .order("course_code");

    if (error) {
      console.error("Course error:", error.message);
    } else {
      setCourses(data || []);
      if (data?.length > 0) {
        setCourseCode(data[0].course_code);
      }
    }
  };

  const fetchSubmissions = async () => {
    const { data, error } = await supabase
      .from("paper_contributions")
      .select("*")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Submission error:", error.message);
    } else {
      setSubmissions(data || []);
    }

    setPageLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!pdfFile) {
      setMessage("Please select a PDF file.");
      return;
    }

    if (pdfFile.type !== "application/pdf") {
      setMessage("Only PDF files are allowed.");
      return;
    }

    if (pdfFile.size > 10 * 1024 * 1024) {
      setMessage("PDF size must be less than 10 MB.");
      return;
    }

    if (!courseCode) {
      setMessage("Please select a course.");
      return;
    }

    setLoading(true);

    const safeFileName = pdfFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${user.id}/${Date.now()}-${safeFileName}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from("paper-contributions")
        .upload(filePath, pdfFile, {
          contentType: "application/pdf",
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from("paper_contributions")
        .insert({
          student_id: user.id,
          student_name: studentName,
          course_code: courseCode,
          semester: Number(semester),
          subject_name: subjectName,
          subject_code: subjectCode || null,
          academic_year: academicYear,
          exam_type: examType,
          pdf_path: filePath,
          status: "Pending"
        });

      if (insertError) {
        await supabase.storage
          .from("paper-contributions")
          .remove([filePath]);

        throw insertError;
      }

      setMessage("Question paper submitted successfully!");
      setStudentName(user.user_metadata?.full_name || "");
      setSubjectName("");
      setSubjectCode("");
      setAcademicYear("");
      setPdfFile(null);

      const fileInput = document.getElementById("contribution-pdf");
      if (fileInput) fileInput.value = "";

      await fetchSubmissions();

    } catch (error) {
      setMessage("Submission failed: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status) => {
    if (status === "Approved") return <CheckCircle size={18} />;
    if (status === "Rejected") return <XCircle size={18} />;
    return <Clock size={18} />;
  };

  return (
    <div className="student-dashboard">

      <nav className="student-dashboard-nav">
        <div className="student-dashboard-logo">
          <GraduationCap size={30} />
          <span>ABES PYQ HUB</span>
        </div>

        <button className="student-logout-btn" onClick={onLogout}>
          <LogOut size={17} /> Logout
        </button>
      </nav>

      <main className="student-dashboard-content">

        <div className="student-dashboard-main">

          <div className="student-dashboard-heading">
            <span>STUDENT PORTAL</span>
            <h1>Welcome, {studentName || "Student"}!</h1>
            <p>Submit question papers and track your contributions.</p>
          </div>

          <div className="contribution-form-card">
            <div className="dashboard-card-heading">
              <Upload size={23} />
              <div>
                <h2>Submit Question Paper</h2>
                <p>Share your academic resources with other students.</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="contribution-form">

              <div className="form-field">
                <label>Student Name</label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>

              <div className="form-field">
                <label>Email Address</label>
                <input type="email" value={user.email || ""} disabled />
              </div>

              <div className="form-field">
                <label>Course / Branch</label>
                <select
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  required
                >
                  {courses.map((course) => (
                    <option key={course.course_code} value={course.course_code}>
                      {course.course_code} - {course.course_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={String(sem)}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Subject Name</label>
                <input
                  type="text"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Enter subject name"
                  required
                />
              </div>

              <div className="form-field">
                <label>Subject Code (Optional)</label>
                <input
                  type="text"
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  placeholder="Enter subject code"
                />
              </div>

              <div className="form-field">
                <label>Academic Year</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="Example: 2025-2026"
                  required
                />
              </div>

              <div className="form-field">
                <label>Exam Type</label>
                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value)}
                >
                  <option>End Semester</option>
                  <option>Mid Semester</option>
                  <option>Sessional</option>
                  <option>Back Paper</option>
                  <option>Other</option>
                </select>
              </div>

              <div className="form-field full-width">
                <label>Upload Question Paper PDF</label>
                <input
                  id="contribution-pdf"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => setPdfFile(e.target.files[0] || null)}
                  required
                />
                <small>PDF only. Maximum file size: 10 MB.</small>
              </div>

              {message && (
                <div className="contribution-message full-width">
                  {message}
                </div>
              )}

              <button
                type="submit"
                className="contribution-submit-btn full-width"
                disabled={loading}
              >
                <Upload size={18} />
                {loading ? "Submitting..." : "Submit Question Paper"}
              </button>

            </form>
          </div>

          <div className="contribution-form-card">
            <div className="dashboard-card-heading">
              <BookOpen size={23} />
              <div>
                <h2>My Contributions</h2>
                <p>Track the status of your submitted papers.</p>
              </div>
            </div>

            {pageLoading ? (
              <p>Loading your contributions...</p>
            ) : submissions.length > 0 ? (

              <div className="student-submissions-list">
                {submissions.map((submission) => (
                  <div className="student-submission-item" key={submission.id}>

                    <FileText size={25} />

                    <div className="submission-info">
                      <h3>{submission.subject_name}</h3>
                      <p>
                        {submission.course_code} • Semester {submission.semester}
                      </p>
                      <small>
                        {submission.academic_year} • {submission.exam_type}
                      </small>
                    </div>

                    <div className={`submission-status ${submission.status.toLowerCase()}`}>
                      {getStatusIcon(submission.status)}
                      {submission.status}
                    </div>

                  </div>
                ))}
              </div>

            ) : (
              <div className="empty-submissions">
                <FileText size={35} />
                <h3>No contributions yet</h3>
                <p>Your submitted question papers will appear here.</p>
              </div>
            )}

          </div>

        </div>

      </main>
    </div>
  );
}

export default StudentDashboard;
