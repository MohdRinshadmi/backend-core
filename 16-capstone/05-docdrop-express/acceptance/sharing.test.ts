/** Milestone M6: roles that are inherited through folders, and links for people without an account. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { api, collectPages, expectInvalid, expectProblem, expectStatus, requireService, sleep, type ApiResponse } from "../../tools/acceptance-kit.ts";
import {
  complete, download, expectFields, getFile, getFolder, LINK_FIELDS, listFiles, newFile, newFolder, newLink, newTus, newUpload, newUser, patchFile, patchFolder, pathOf,
  redeem, sendParts, share, statuses, together, tryDownloadUrl, tryFolder, tryGrant, tryLink, tryUpload, tusPatch, type Folder, type Session,
} from "./helpers.ts";

before(() => requireService());

const redirect = (res: ApiResponse): string => {
  expectStatus(res, 303);
  assert.match(res.headers.get("cache-control") ?? "", /no-store/);
  return res.headers.get("location")!;
};

describe("who may do what", () => {
  // 0: may do it, 403: sees it but may not, 404: does not see it
  const matrix: [action: string, viewer: number, editor: number, run: (who: Session, x: { folder: Folder; fileId: string; inner: Folder }) => Promise<ApiResponse>][] = [
    ["see a folder", 0, 0, (w, x) => getFolder(w, x.folder.id)],
    ["list files", 0, 0, (w, x) => api.get(`/files?folder_id=${x.folder.id}`, { token: w.token })],
    ["see a file", 0, 0, (w, x) => getFile(w, x.fileId)],
    ["download", 0, 0, (w, x) => tryDownloadUrl(w, x.fileId)],
    ["upload", 403, 0, (w, x) => tryUpload(w, { folder_id: x.folder.id, name: "a", size: 1 })],
    ["create a folder", 403, 0, (w, x) => tryFolder(w, x.folder.id)],
    ["rename a folder", 403, 0, (w, x) => patchFolder(w, x.folder.id, { name: "New" })],
    ["rename a file", 403, 0, (w, x) => patchFile(w, x.fileId, { name: "new" })],
    ["see roles", 403, 403, (w, x) => api.get(`/folders/${x.folder.id}/grants`, { token: w.token })],
    ["give roles", 403, 403, (w, x) => tryGrant(w, x.folder.id, w.user.email, "editor")],
    ["see share links", 403, 403, (w, x) => api.get(`/files/${x.fileId}/share-links`, { token: w.token })],
    ["create a share link", 403, 403, (w, x) => tryLink(w, x.fileId)],
    ["delete the shared folder itself", 403, 403, (w, x) => api.delete(`/folders/${x.folder.id}`, { token: w.token })],
    ["delete a folder inside", 403, 0, (w, x) => api.delete(`/folders/${x.inner.id}`, { token: w.token })],
    ["delete a file", 403, 0, (w, x) => api.delete(`/files/${x.fileId}`, { token: w.token })],
  ];

  it("M6: follows the table, for viewer, editor and strangers", async () => {
    const [owner, viewer, editor, stranger] = await Promise.all([newUser(), newUser(), newUser(), newUser()]);
    const folder = await newFolder(owner);
    const [inner, file] = await Promise.all([newFolder(owner, folder.id), newFile(owner, randomBytes(100), { folder_id: folder.id })]);
    await Promise.all([share(owner, folder.id, viewer, "viewer"), share(owner, folder.id, editor, "editor")]);
    const x = { folder, inner, fileId: file.id };
    const people: [string, Session, (row: (typeof matrix)[number]) => number][] = [["stranger", stranger, () => 404], ["viewer", viewer, (r) => r[1]], ["editor", editor, (r) => r[2]]];
    for (const [name, who, expected] of people) {
      for (const row of matrix) {
        const res = await row[3](who, x);
        const want = expected(row);
        if (want === 0) assert.ok(res.status < 300, `${name}: ${row[0]} gave ${res.status}: ${res.text.slice(0, 200)}`);
        else assert.equal(res.status, want, `${name}: ${row[0]}`);
        if (want === 403) expectProblem(res, 403, "insufficient_role");
      }
    }
  });

  it("M6: a role is valid for everything below, and ends with the next request", async () => {
    const [owner, friend] = await Promise.all([newUser(), newUser()]);
    const top = await newFolder(owner);
    const middle = await newFolder(owner, top.id);
    const deep = await newFolder(owner, middle.id);
    const file = await newFile(owner, randomBytes(10), { folder_id: deep.id });
    await share(owner, middle.id, friend, "viewer");

    assert.equal((await getFolder(friend, deep.id)).body.role, "viewer");
    assert.equal((await getFolder(friend, deep.id)).body.parent_id, middle.id);
    expectStatus(await getFile(friend, file.id), 200);
    expectProblem(await getFolder(friend, top.id), 404, "not_found");
    assert.equal((await getFolder(friend, middle.id)).body.parent_id, null, "the friend must not learn the ID of a folder that they cannot see");
    const shared = await collectPages<Folder>("/shared-folders", { token: friend.token });
    assert.deepEqual(shared.map((f) => [f.id, f.parent_id, f.owner.id]), [[middle.id, null, owner.user.id]]);

    expectStatus(await api.delete(`/folders/${middle.id}/grants/${friend.user.id}`, { token: owner.token }), 204);
    for (const res of [await getFile(friend, file.id), await getFolder(friend, deep.id), await tryDownloadUrl(friend, file.id)]) expectProblem(res, 404, "not_found");
    assert.deepEqual(await collectPages("/shared-folders", { token: friend.token }), []);
  });

  it("M6: the highest role counts", async () => {
    const [owner, a, b] = await Promise.all([newUser(), newUser(), newUser()]);
    const top = await newFolder(owner);
    const below = await newFolder(owner, top.id);
    await Promise.all([share(owner, top.id, a, "viewer"), share(owner, below.id, a, "editor"), share(owner, top.id, b, "editor"), share(owner, below.id, b, "viewer")]);
    assert.deepEqual([(await getFolder(a, top.id)).body.role, (await getFolder(a, below.id)).body.role], ["viewer", "editor"]);
    assert.equal((await getFolder(b, below.id)).body.role, "editor");
  });

  it("M6: moving changes who can see something", async () => {
    const [owner, friend] = await Promise.all([newUser(), newUser()]);
    const [open, secret] = await Promise.all([newFolder(owner), newFolder(owner)]);
    await share(owner, open.id, friend, "editor");
    const file = await newFile(owner, randomBytes(10), { folder_id: open.id });
    expectStatus(await getFile(friend, file.id), 200);
    expectStatus(await patchFile(owner, file.id, { folder_id: secret.id }), 200);
    expectProblem(await getFile(friend, file.id), 404, "not_found");
    expectStatus(await patchFolder(owner, secret.id, { parent_id: open.id }), 200);
    expectStatus(await getFile(friend, file.id), 200);

    // The friend may move things inside, but not take them home, and not move the shared folder itself.
    expectStatus(await patchFile(friend, file.id, { folder_id: open.id }), 200);
    expectProblem(await patchFile(friend, file.id, { folder_id: friend.root }), 409, "different_owner");
    expectProblem(await patchFolder(friend, secret.id, { parent_id: friend.root }), 409, "different_owner");
    const other = await newFolder(owner);
    expectProblem(await patchFolder(friend, secret.id, { parent_id: other.id }), 404, "not_found");
    expectProblem(await patchFolder(friend, open.id, { parent_id: secret.id }), 403, "insufficient_role");
  });

  it("M6: gives and changes roles, and people can leave", async () => {
    const [owner, friend] = await Promise.all([newUser(), newUser("Finn")]);
    const folder = await newFolder(owner);
    const first = await tryGrant(owner, folder.id, friend.user.email.toUpperCase(), "viewer");
    expectStatus(first, 200);
    expectFields(first.body, "user role created_at");
    assert.deepEqual(first.body.user, { id: friend.user.id, display_name: "Finn" });
    await share(owner, folder.id, friend, "editor");
    const list = await collectPages(`/folders/${folder.id}/grants`, { token: owner.token });
    assert.deepEqual(list.map((g) => [g.user.id, g.role]), [[friend.user.id, "editor"]], "a second PUT changes the role and adds no second one");

    expectStatus(await api.delete(`/folders/${folder.id}/grants/${friend.user.id}`, { token: friend.token }), 204);
    expectProblem(await getFolder(friend, folder.id), 404, "not_found");
    expectProblem(await tryGrant(owner, folder.id, owner.user.email, "viewer"), 409, "already_owner");
    expectProblem(await tryGrant(owner, owner.root, friend.user.email, "viewer"), 409, "root_folder");
    expectProblem(await tryGrant(owner, folder.id, "nobody-has-this@example.test", "viewer"), 422, "unknown_user");
    expectInvalid(await tryGrant(owner, folder.id, friend.user.email, "owner"), "role");
  });

  it("M6: checks the right to upload again at the end", async () => {
    const [owner, editor] = await Promise.all([newUser(), newUser()]);
    const folder = await newFolder(owner);
    await share(owner, folder.id, editor, "editor");
    const parts = await newUpload(editor, 1000, { folder_id: folder.id });
    await sendParts(editor, parts, randomBytes(1000), [1]);
    const tus = await newTus(editor, 1000, { folder_id: folder.id });

    await share(owner, folder.id, editor, "viewer");
    expectProblem(await complete(editor, parts.id), 403, "insufficient_role");
    expectProblem(await tusPatch(editor, tus.path, 0, randomBytes(1000)), 403, "insufficient_role");
    assert.deepEqual(await listFiles(owner, folder.id), []);
  });
});

describe("share links", () => {
  it("M6: a one-time link survives previews and works exactly once", async () => {
    const dana = await newUser("Dana");
    const bytes = randomBytes(3000);
    const file = await newFile(dana, bytes, { name: "contract.bin" });
    const link = await newLink(dana, file.id, { max_uses: 1 });
    for (let i = 0; i < 3; i++) {
      const page = await api.get(link.path);
      expectStatus(page, 200);
      assert.match(page.headers.get("cache-control") ?? "", /no-store/);
      expectFields(page.body, "name size media_type shared_by expires_at uses_left");
      assert.deepEqual([page.body.name, page.body.size, page.body.shared_by, page.body.uses_left], ["contract.bin", 3000, "Dana", 1]);
    }
    await api.head(link.path);
    const target = redirect(await redeem(link.path));
    const res = await download(target);
    assert.ok(res.bytes.equals(bytes));
    expectProblem(await redeem(link.path), 410, "link_used_up");
    expectProblem(await api.get(link.path), 410, "link_used_up");
    // The address from the one use still works, so that a broken download can continue.
    const rest = await download(target, { range: "bytes=1000-", "if-range": res.headers.get("etag")! });
    assert.equal(rest.status, 206);
    assert.ok(rest.bytes.equals(bytes.subarray(1000)));
  });

  it("M6: counts uses correctly when many people click at once", async () => {
    const dana = await newUser();
    const file = await newFile(dana);
    const link = await newLink(dana, file.id, { max_uses: 5 });
    assert.deepEqual(statuses(await together(30, () => redeem(link.path))), { 303: 5, 410: 25 });
    const [listed] = await collectPages(`/files/${file.id}/share-links`, { token: dana.token });
    expectFields(listed, LINK_FIELDS);
    assert.deepEqual([listed.uses, listed.max_uses, listed.url], [5, 5, link.url]);
  });

  it("M6: a link ends when it expires, when it is revoked and when the file is deleted", async () => {
    const dana = await newUser();
    const file = await newFile(dana);
    const [short, revoked, orphan] = [await newLink(dana, file.id, { expires_in_seconds: 1 }), await newLink(dana, file.id), await newLink(dana, file.id)];
    await sleep(1500);
    for (const res of [await api.get(short.path), await redeem(short.path)]) expectProblem(res, 410, "link_expired");
    for (let i = 0; i < 2; i++) expectStatus(await api.delete(`/share-links/${revoked.id}`, { token: dana.token }), 204);
    for (const res of [await api.get(revoked.path), await redeem(revoked.path)]) expectProblem(res, 410, "link_revoked");
    expectStatus(await redeem(orphan.path), 303);
    expectStatus(await api.delete(`/files/${file.id}`, { token: dana.token }), 204);
    expectProblem(await redeem(orphan.path), 404, "not_found");
  });

  it("M6: a changed link is worthless, and so is a download address in its place", async () => {
    const dana = await newUser();
    const file = await newFile(dana);
    const { path } = await newLink(dana, file.id);
    const token = path.slice(3);
    // Changes one character at a time. The very last one is left out, because some of its bits may not count.
    for (const at of [0, Math.floor(token.length / 3), Math.floor(token.length / 2), token.length - 5]) {
      const changed = token.slice(0, at) + (token[at] === "A" ? "B" : "A") + token.slice(at + 1);
      expectProblem(await redeem(`/s/${changed}`), 404, "not_found");
    }
    const target = redirect(await redeem(path));
    expectProblem(await redeem(`/s/${pathOf(target).split("/").at(-1)}`), 404, "not_found");
    assert.equal((await download(`${new URL(target).origin}/d/${token}`)).status, 404, "both kinds of tokens are signed in the same way");
  });

  it("M6: shows browsers a page without scripts, in which the file name is only text", async () => {
    const dana = await newUser("<b>Dana</b>");
    const name = "<img src=x onerror=alert(1)>.txt";
    const file = await newFile(dana, randomBytes(10), { name });
    const link = await newLink(dana, file.id);
    const page = await api.get(link.path, { headers: { accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8" } });
    expectStatus(page, 200);
    assert.match(page.headers.get("content-type") ?? "", /^text\/html\b/);
    assert.match(page.text, /<form[^>]+method="?post/i);
    assert.ok(page.text.includes("&lt;img src=x"), "the name must be visible, as text");
    assert.doesNotMatch(page.text, /<img|<b>Dana|<script/i);
    const csp = page.headers.get("content-security-policy") ?? "";
    assert.match(csp, /default-src 'none'/);
    assert.doesNotMatch(csp, /script-src(?! 'none')/);
    const target = new URL(redirect(await redeem(link.path))).origin;
    // Chrome applies form-action to the redirect as well. Without the download origin in it, the button does nothing.
    const formAction = csp.match(/form-action ([^;]*)/)?.[1];
    if (formAction !== undefined) assert.ok(formAction.includes(target), `form-action must allow ${target}`);
  });

  it("M6: checks the input", async () => {
    const dana = await newUser();
    const file = await newFile(dana);
    expectInvalid(await tryLink(dana, file.id, { expires_in_seconds: 2_592_001, max_uses: 0, password: "x" }), "expires_in_seconds", "max_uses", "password");
    const usual = await newLink(dana, file.id);
    assert.equal(usual.max_uses, null);
    assert.ok(Math.abs(Date.parse(usual.expires_at) - Date.parse(usual.created_at) - 604_800_000) < 2000, "the default is seven days");
  });
});
