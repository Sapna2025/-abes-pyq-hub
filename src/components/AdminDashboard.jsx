
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

function AdminDashboard({ user }) {
  // Courses
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);

  // Question paper upload
  const [branch, setBranch] = useState("");
  const [semester, setSemester] = useState("1");
  const [subject, setSubject] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [examType, setExamType] = useState("End Semester");
  const [pdf, setPdf] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Question paper management
  const [uploadedPapers, setUploadedPapers] = useState([]);
  const [fetchingPapers, setFetchingPapers] = useState(true);
  const [paperManagementMessage, setPaperManagementMessage] = useState("");

  // Notes upload
  const [notesCourse, setNotesCourse] = useState("");
  const [notesSemester, setNotesSemester] = useState("1");
  const [notesSubject, setNotesSubject] = useState("");
  const [notesSubjectCode, setNotesSubjectCode] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteDescription, setNoteDescription] = useState("");
  const [notesPdf, setNotesPdf] = useState(null);
  const [notesMessage, setNotesMessage] = useState("");
  const [notesLoading, setNotesLoading] = useState(false);

  // Notes management
  const [uploadedNotes, setUploadedNotes] = useState([]);
  const [fetchingNotes, setFetchingNotes] = useState(true);
  const [managementMessage, setManagementMessage] = useState("");

  // Student contributions
  const [studentContributions, setStudentContributions] = useState([]);
  const [fetchingContributions, setFetchingContributions] = useState(true);
  const [contributionMessage, setContributionMessage] = useState("");
  const [processingContribution, setProcessingContribution] = useState(null);

  // Fetch active courses
  const fetchCourses = async () => {
    const { data, error } = await supabase
      .from("courses")
      .select("course_code, course_name, course_category")
      .eq("is_active", true)
      .order("course_code");

    if (error) {
      console.error("Error fetching courses:", error.message);
    } else {
      setCourses(data || []);

      if (data && data.length > 0) {
        setBranch(data[0].course_code);
        setNotesCourse(data[0].course_code);
      }
    }

    setCoursesLoading(false);
  };

  // Fetch question papers
  const fetchPapers = async () => {
    setFetchingPapers(true);

    const { data, error } = await supabase
      .from("question_papers")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching question papers:", error.message);
      setPaperManagementMessage(error.message);
    } else {
      setUploadedPapers(data || []);
    }

    setFetchingPapers(false);
  };

  // Fetch study notes
  const fetchNotes = async () => {
    setFetchingNotes(true);

    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching notes:", error.message);
      setManagementMessage(error.message);
    } else {
      setUploadedNotes(data || []);
    }

    setFetchingNotes(false);
  };

  // Fetch student submissions
  const fetchStudentContributions = async () => {
    setFetchingContributions(true);

    const { data, error } = await supabase
      .from("paper_contributions")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching contributions:", error.message);
      setContributionMessage(error.message);
    } else {
      setStudentContributions(data || []);
    }

    setFetchingContributions(false);
  };

  // Load dashboard data
  useEffect(() => {
    fetchCourses();
    fetchPapers();
    fetchNotes();
    fetchStudentContributions();
  }, []);

  // View student-submitted PDF
  const viewStudentContribution = async (contribution) => {
    setContributionMessage("");

    const { data, error } = await supabase.storage
      .from("paper-contributions")
      .createSignedUrl(contribution.pdf_path, 60);

    if (error) {
      setContributionMessage("Unable to open PDF: " + error.message);
      return;
    }

    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  // Approve student-submitted question paper
  const approveStudentContribution = async (contribution) => {
    const confirmed = window.confirm(
      `Are you sure you want to approve "${contribution.subject_name}"?`
    );

    if (!confirmed) return;

    setProcessingContribution(contribution.id);
    setContributionMessage("");

    // Download submitted PDF
    const { data: fileData, error: downloadError } =
      await supabase.storage
        .from("paper-contributions")
        .download(contribution.pdf_path);

    if (downloadError) {
      setContributionMessage(
        "Unable to retrieve student PDF: " + downloadError.message
      );
      setProcessingContribution(null);
      return;
    }

    // Create a new file path
    const fileName = contribution.pdf_path.split("/").pop();
    const filePath = `approved-${Date.now()}-${fileName}`;

    // Upload PDF to question-papers bucket
    const { error: uploadError } = await supabase.storage
      .from("question-papers")
      .upload(filePath, fileData, {
        contentType: "application/pdf"
      });

    if (uploadError) {
      setContributionMessage(
        "Unable to copy PDF: " + uploadError.message
      );
      setProcessingContribution(null);
      return;
    }

    // Add approved paper to question_papers table
    const { error: insertError } = await supabase
      .from("question_papers")
      .insert({
        branch: contribution.course_code,
        semester: contribution.semester,
        subject_name: contribution.subject_name,
        subject_code: contribution.subject_code,
        academic_year: contribution.academic_year,
        exam_type: contribution.exam_type,
        pdf_path: filePath,
        is_published: true
      });

    if (insertError) {
      await supabase.storage
        .from("question-papers")
        .remove([filePath]);

      setContributionMessage(
        "Unable to approve paper: " + insertError.message
      );
      setProcessingContribution(null);
      return;
    }

    // Update submission status
    const { data: updatedContribution, error: updateError } =
      await supabase
        .from("paper_contributions")
        .update({ status: "Approved" })
        .eq("id", contribution.id)
        .eq("status", "Pending")
        .select("id")
        .maybeSingle();

    if (updateError || !updatedContribution) {
      setContributionMessage(
        "Paper was added, but submission status could not be updated. Check the submission before retrying."
      );
    } else {
      setContributionMessage(
        "Student question paper approved and published successfully!"
      );
    }

    await fetchPapers();
    await fetchStudentContributions();

    setProcessingContribution(null);
  };

  // Reject student-submitted question paper
  const rejectStudentContribution = async (contribution) => {
    const confirmed = window.confirm(
      `Are you sure you want to reject "${contribution.subject_name}"?`
    );

    if (!confirmed) return;

    setProcessingContribution(contribution.id);
    setContributionMessage("");

    const { data, error } = await supabase
      .from("paper_contributions")
      .update({ status: "Rejected" })
      .eq("id", contribution.id)
      .eq("status", "Pending")
      .select("id")
      .maybeSingle();

    if (error) {
      setContributionMessage("Rejection failed: " + error.message);
    } else if (!data) {
      setContributionMessage(
        "This submission has already been processed."
      );
    } else {
      setContributionMessage("Student question paper rejected.");
    }

    await fetchStudentContributions();
    setProcessingContribution(null);
  };

  // Upload question paper
  const handleUpload = async (e) => {
    e.preventDefault();

    if (!pdf) {
      setMessage("Please select a PDF file.");
      return;
    }

    if (pdf.type !== "application/pdf") {
      setMessage("Only PDF files are allowed.");
      return;
    }

    if (pdf.size > 10 * 1024 * 1024) {
      setMessage("PDF must be smaller than 10 MB.");
      return;
    }

    setLoading(true);
    setMessage("");

    const filePath = `${Date.now()}-${pdf.name.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    )}`;

    const { error: uploadError } = await supabase.storage
      .from("question-papers")
      .upload(filePath, pdf);

    if (uploadError) {
      setMessage(uploadError.message);
      setLoading(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("question_papers")
      .insert({
        branch,
        semester: Number(semester),
        subject_name: subject,
        subject_code: subjectCode || null,
        academic_year: academicYear,
        exam_type: examType,
        pdf_path: filePath,
        is_published: false
      });

    if (insertError) {
      await supabase.storage
        .from("question-papers")
        .remove([filePath]);

      setMessage(insertError.message);
    } else {
      setMessage(
        "Question paper uploaded successfully! Awaiting publication."
      );

      setSubject("");
      setSubjectCode("");
      setAcademicYear("");
      setPdf(null);
      e.target.reset();

      await fetchPapers();
    }

    setLoading(false);
  };

  // Upload study notes
  const handleNotesUpload = async (e) => {
    e.preventDefault();

    if (!notesPdf) {
      setNotesMessage("Please select a notes PDF.");
      return;
    }

    if (notesPdf.type !== "application/pdf") {
      setNotesMessage("Only PDF files are allowed.");
      return;
    }

    if (notesPdf.size > 10 * 1024 * 1024) {
      setNotesMessage("PDF must be smaller than 10 MB.");
      return;
    }

    setNotesLoading(true);
    setNotesMessage("");

    const filePath = `notes-${Date.now()}-${notesPdf.name.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    )}`;

    const { error: uploadError } = await supabase.storage
      .from("study-notes")
      .upload(filePath, notesPdf);

    if (uploadError) {
      setNotesMessage(uploadError.message);
      setNotesLoading(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("notes")
      .insert({
        course_code: notesCourse,
        semester: Number(notesSemester),
        subject_name: notesSubject,
        subject_code: notesSubjectCode || null,
        note_title: noteTitle,
        description: noteDescription || null,
        pdf_path: filePath,
        is_published: false
      });

    if (insertError) {
      await supabase.storage
        .from("study-notes")
        .remove([filePath]);

      setNotesMessage(insertError.message);
    } else {
      setNotesMessage(
        "Notes uploaded successfully! Awaiting publication."
      );

      setNotesSubject("");
      setNotesSubjectCode("");
      setNoteTitle("");
      setNoteDescription("");
      setNotesPdf(null);
      e.target.reset();

      await fetchNotes();
    }

    setNotesLoading(false);
  };

  // Publish or unpublish question paper
  const togglePaperPublish = async (paper) => {
    setPaperManagementMessage("");

    const { error } = await supabase
      .from("question_papers")
      .update({ is_published: !paper.is_published })
      .eq("id", paper.id);

    if (error) {
      setPaperManagementMessage(error.message);
      return;
    }

    setPaperManagementMessage(
      paper.is_published
        ? "Question paper unpublished successfully."
        : "Question paper published successfully."
    );

    await fetchPapers();
  };

  // Delete question paper
  const deletePaper = async (paper) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${paper.subject_name}"?`
    );

    if (!confirmed) return;

    setPaperManagementMessage("");

    const { error: storageError } = await supabase.storage
      .from("question-papers")
      .remove([paper.pdf_path]);

    if (storageError) {
      setPaperManagementMessage(
        "Unable to delete PDF: " + storageError.message
      );
      return;
    }

    const { error: dbError } = await supabase
      .from("question_papers")
      .delete()
      .eq("id", paper.id);

    if (dbError) {
      setPaperManagementMessage(
        "PDF was deleted, but database record remains: " + dbError.message
      );
      return;
    }

    setPaperManagementMessage("Question paper deleted successfully.");
    await fetchPapers();
  };

  // Publish or unpublish notes
  const toggleNotesPublish = async (note) => {
    setManagementMessage("");

    const { error } = await supabase
      .from("notes")
      .update({ is_published: !note.is_published })
      .eq("id", note.id);

    if (error) {
      setManagementMessage(error.message);
      return;
    }

    setManagementMessage(
      note.is_published
        ? "Notes unpublished successfully."
        : "Notes published successfully."
    );

    await fetchNotes();
  };

  // Delete notes
  const deleteNotes = async (note) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${note.note_title}"?`
    );

    if (!confirmed) return;

    setManagementMessage("");

    const { error: storageError } = await supabase.storage
      .from("study-notes")
      .remove([note.pdf_path]);

    if (storageError) {
      setManagementMessage(
        "Unable to delete PDF: " + storageError.message
      );
      return;
    }

    const { error: deleteError } = await supabase
      .from("notes")
      .delete()
      .eq("id", note.id);

    if (deleteError) {
      setManagementMessage(
        "PDF was deleted, but database record remains: " +
        deleteError.message
      );
      return;
    }

    setManagementMessage("Notes deleted successfully.");
    await fetchNotes();
  };

  // Logout
  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.reload();
  };

  return (
    <div className="admin-dashboard">
      <h1>Admin Dashboard</h1>

      <p>Logged in as: {user.email}</p>

      <button type="button" onClick={handleLogout}>
        Logout
      </button>

      {coursesLoading ? (
        <p>Loading courses...</p>
      ) : courses.length === 0 ? (
        <p>No active courses found. Please check your courses table.</p>
      ) : (
        <>
          {/* STUDENT CONTRIBUTIONS */}

          <hr />

          <h2>Student Question Paper Contributions</h2>

          {contributionMessage && <p>{contributionMessage}</p>}

          <button
            type="button"
            onClick={fetchStudentContributions}
            disabled={fetchingContributions}
          >
            {fetchingContributions
              ? "Refreshing..."
              : "Refresh Submissions"}
          </button>

          {fetchingContributions ? (
            <p>Loading student submissions...</p>
          ) : studentContributions.length === 0 ? (
            <p>No student submissions found.</p>
          ) : (
            <div className="papers-management-list">
              {studentContributions.map((contribution) => (
                <div
                  className="papers-management-card"
                  key={contribution.id}
                >
                  <h3>{contribution.subject_name}</h3>

                  <p>
                    <strong>Student:</strong> {contribution.student_name}
                  </p>

                  <p>
                    <strong>Course:</strong> {contribution.course_code}
                  </p>

                  <p>
                    <strong>Semester:</strong> {contribution.semester}
                  </p>

                  <p>
                    <strong>Subject Code:</strong>{" "}
                    {contribution.subject_code || "N/A"}
                  </p>

                  <p>
                    <strong>Academic Year:</strong>{" "}
                    {contribution.academic_year}
                  </p>

                  <p>
                    <strong>Exam Type:</strong> {contribution.exam_type}
                  </p>

                  <p>
                    <strong>Submitted On:</strong>{" "}
                    {new Date(contribution.created_at).toLocaleDateString()}
                  </p>

                  <p>
                    <strong>Status:</strong> {contribution.status}
                  </p>

                  <button
                    type="button"
                    onClick={() => viewStudentContribution(contribution)}
                  >
                    View Submitted PDF
                  </button>

                  {contribution.status === "Pending" && (
                    <>
                      <button
                        type="button"
                        disabled={processingContribution === contribution.id}
                        onClick={() =>
                          approveStudentContribution(contribution)
                        }
                      >
                        {processingContribution === contribution.id
                          ? "Processing..."
                          : "Approve"}
                      </button>

                      <button
                        type="button"
                        disabled={processingContribution === contribution.id}
                        onClick={() =>
                          rejectStudentContribution(contribution)
                        }
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* QUESTION PAPER UPLOAD */}

          <hr />
          <h2>Upload Question Paper</h2>

          <form onSubmit={handleUpload}>
            <label>Course / Branch</label>

            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              required
            >
              {courses.map((course) => (
                <option
                  key={course.course_code}
                  value={course.course_code}
                >
                  {course.course_name} ({course.course_code})
                </option>
              ))}
            </select>

            <label>Semester</label>

            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                <option key={item} value={item}>
                  Semester {item}
                </option>
              ))}
            </select>

            <label>Subject Name</label>

            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />

            <label>Subject Code (optional)</label>

            <input
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
            />

            <label>Academic Year</label>

<select
  value={academicYear}
  onChange={(e) => setAcademicYear(e.target.value)}
  required
>
  <option value="">Select Academic Year</option>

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

            <label>Exam Type</label>

            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value)}
            >
              <option>Mid Semester</option>
              <option>End Semester</option>
              <option>Back Paper</option>
              <option>Practical</option>
            </select>

            <label>Question Paper PDF</label>

            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setPdf(e.target.files[0] || null)}
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Uploading..." : "Upload Question Paper"}
            </button>
          </form>

          {message && <p>{message}</p>}

          {/* QUESTION PAPER MANAGEMENT */}

          <hr />
          <h2>Manage Uploaded Question Papers</h2>

          {paperManagementMessage && <p>{paperManagementMessage}</p>}

          {fetchingPapers ? (
            <p>Loading uploaded question papers...</p>
          ) : uploadedPapers.length === 0 ? (
            <p>No question papers uploaded yet.</p>
          ) : (
            <div className="papers-management-list">
              {uploadedPapers.map((paper) => (
                <div
                  className="papers-management-card"
                  key={paper.id}
                >
                  <h3>{paper.subject_name}</h3>

                  <p>
                    <strong>Course:</strong> {paper.branch}
                  </p>

                  <p>
                    <strong>Semester:</strong> {paper.semester}
                  </p>

                  <p>
                    <strong>Subject Code:</strong>{" "}
                    {paper.subject_code || "N/A"}
                  </p>

                  <p>
                    <strong>Academic Year:</strong> {paper.academic_year}
                  </p>

                  <p>
                    <strong>Exam Type:</strong> {paper.exam_type}
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    {paper.is_published ? "Published" : "Unpublished"}
                  </p>

                  <button
                    type="button"
                    onClick={() => togglePaperPublish(paper)}
                  >
                    {paper.is_published ? "Unpublish" : "Publish"}
                  </button>

                  <button
                    type="button"
                    onClick={() => deletePaper(paper)}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* STUDY NOTES UPLOAD */}

          <hr />
          <h2>Upload Study Notes</h2>

          <form onSubmit={handleNotesUpload}>
            <label>Course</label>

            <select
              value={notesCourse}
              onChange={(e) => setNotesCourse(e.target.value)}
              required
            >
              {courses.map((course) => (
                <option
                  key={course.course_code}
                  value={course.course_code}
                >
                  {course.course_name} ({course.course_code})
                </option>
              ))}
            </select>

            <label>Semester</label>

            <select
              value={notesSemester}
              onChange={(e) => setNotesSemester(e.target.value)}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                <option key={item} value={item}>
                  Semester {item}
                </option>
              ))}
            </select>

            <label>Subject Name</label>

            <input
              value={notesSubject}
              onChange={(e) => setNotesSubject(e.target.value)}
              placeholder="e.g. Data Structures"
              required
            />

            <label>Subject Code (optional)</label>

            <input
              value={notesSubjectCode}
              onChange={(e) => setNotesSubjectCode(e.target.value)}
            />

            <label>Notes Title</label>

            <input
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="e.g. Unit 1 - Introduction to Data Structures"
              required
            />

            <label>Description (optional)</label>

            <textarea
              value={noteDescription}
              onChange={(e) => setNoteDescription(e.target.value)}
              placeholder="Write a short description of these notes..."
              rows="3"
            />

            <label>Notes PDF</label>

            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setNotesPdf(e.target.files[0] || null)}
              required
            />

            <button type="submit" disabled={notesLoading}>
              {notesLoading ? "Uploading..." : "Upload Notes"}
            </button>
          </form>

          {notesMessage && <p>{notesMessage}</p>}

          {/* NOTES MANAGEMENT */}

          <hr />
          <h2>Manage Uploaded Notes</h2>

          {managementMessage && <p>{managementMessage}</p>}

          {fetchingNotes ? (
            <p>Loading uploaded notes...</p>
          ) : uploadedNotes.length === 0 ? (
            <p>No notes uploaded yet.</p>
          ) : (
            <div className="notes-management-list">
              {uploadedNotes.map((note) => (
                <div
                  key={note.id}
                  className="notes-management-card"
                >
                  <h3>{note.note_title}</h3>

                  <p>
                    <strong>Course:</strong> {note.course_code}
                  </p>

                  <p>
                    <strong>Semester:</strong> {note.semester}
                  </p>

                  <p>
                    <strong>Subject:</strong> {note.subject_name}
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    {note.is_published ? "Published" : "Unpublished"}
                  </p>

                  <button
                    type="button"
                    onClick={() => toggleNotesPublish(note)}
                  >
                    {note.is_published ? "Unpublish" : "Publish"}
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteNotes(note)}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default AdminDashboard;
