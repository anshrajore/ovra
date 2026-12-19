import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";

describe("Google Workspace Productivity & Education Connectors", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("compiles Google Contacts list and search requests", () => {
    const contacts = v2NodeRegistry.get("ovra.googleContacts")!;
    const req = compileDeclarativeRequest(
      contacts.description,
      { operation: "list" },
      1,
      (e) => e
    );
    expect(req.method).toBe("GET");
    expect(req.url).toContain("https://people.googleapis.com/v1/people/me/connections");
    expect(req.url).toContain("personFields=names");
  });

  it("compiles Google Tasks createTask request", () => {
    const tasks = v2NodeRegistry.get("ovra.googleTasks")!;
    const req = compileDeclarativeRequest(
      tasks.description,
      { operation: "createTask", taskListId: "@default", title: "Review OAuth" },
      1,
      (e) => e
    );
    expect(req.method).toBe("POST");
    expect(req.url).toContain("https://tasks.googleapis.com/tasks/v1/lists/%40default/tasks");
    expect(req.body).toEqual({ title: "Review OAuth" });
  });

  it("compiles Google Meet, Slides, Keep, and Classroom requests", () => {
    const meet = v2NodeRegistry.get("ovra.googleMeet")!;
    const meetReq = compileDeclarativeRequest(meet.description, { operation: "createSpace" }, 1, (e) => e);
    expect(meetReq.method).toBe("POST");
    expect(meetReq.url).toBe("https://meet.googleapis.com/v2/spaces");

    const slides = v2NodeRegistry.get("ovra.googleSlides")!;
    const slidesReq = compileDeclarativeRequest(
      slides.description,
      { operation: "createPresentation", title: "Board Deck" },
      1,
      (e) => e
    );
    expect(slidesReq.method).toBe("POST");
    expect(slidesReq.url).toBe("https://slides.googleapis.com/v1/presentations");

    const keep = v2NodeRegistry.get("ovra.googleKeep")!;
    const keepReq = compileDeclarativeRequest(keep.description, { operation: "listNotes" }, 1, (e) => e);
    expect(keepReq.method).toBe("GET");
    expect(keepReq.url).toBe("https://keep.googleapis.com/v1/notes");

    const classroom = v2NodeRegistry.get("ovra.googleClassroom")!;
    const classroomReq = compileDeclarativeRequest(
      classroom.description,
      { operation: "listCourses" },
      1,
      (e) => e
    );
    expect(classroomReq.method).toBe("GET");
    expect(classroomReq.url).toBe("https://classroom.googleapis.com/v1/courses");
  });
});
