import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Test de funciones puras de sesión (resolveSessionFromUser)
// Importamos directamente la función desde auth.service
import { resolveSessionFromUser } from "../../src/services/auth.service.js";

describe("resolveSessionFromUser", () => {
  it("debería retornar type=superadmin para un usuario superadmin", () => {
    const user = {
      id: "abc123",
      firstName: "Admin",
      lastName: "Super",
      email: "admin@test.com",
      role: "superadmin",
      memberships: [],
    };

    const result = resolveSessionFromUser(user);

    assert.equal(result.type, "superadmin");
    assert.deepEqual(result.sessionUser, {
      id: "abc123",
      firstName: "Admin",
      lastName: "Super",
      email: "admin@test.com",
      role: "superadmin",
      sessionRevision: 0,
    });
    assert.equal(result.tempUser, undefined);
    assert.equal(result.memberships, undefined);
  });

  it("debería retornar type=single para usuario con 1 membresía", () => {
    const user = {
      id: "user1",
      firstName: "Juan",
      lastName: "Pérez",
      email: "juan@test.com",
      role: "user",
      memberships: [
        {
          id: "mem1",
          businessId: "biz1",
          businessName: "Mi Negocio",
          businessSlug: "mi-negocio",
          role: "admin",
        },
      ],
    };

    const result = resolveSessionFromUser(user);

    assert.equal(result.type, "single");
    assert.equal(result.sessionUser.id, "user1");
    assert.equal(result.sessionUser.role, "admin");
    assert.equal(result.sessionUser.businessId, "biz1");
    assert.equal(result.sessionUser.businessSlug, "mi-negocio");
  });

  it("debería retornar type=needs_selection para usuario con múltiples membresías", () => {
    const user = {
      id: "user2",
      firstName: "María",
      lastName: "López",
      email: "maria@test.com",
      role: "user",
      memberships: [
        { id: "mem1", businessId: "biz1", businessSlug: "negocio-1", role: "admin" },
        { id: "mem2", businessId: "biz2", businessSlug: "negocio-2", role: "worker" },
      ],
    };

    const result = resolveSessionFromUser(user);

    assert.equal(result.type, "needs_selection");
    assert.ok(result.tempUser);
    assert.equal(result.tempUser.id, "user2");
    assert.equal(result.memberships.length, 2);
    assert.equal(result.sessionUser, undefined);
  });

  it("debería lanzar error para usuario sin membresías (no superadmin)", () => {
    const user = {
      id: "user3",
      firstName: "Pedro",
      lastName: "García",
      email: "pedro@test.com",
      role: "user",
      memberships: [],
    };

    assert.throws(
      () => resolveSessionFromUser(user),
      { message: "Tu cuenta no tiene ningún negocio asociado" }
    );
  });

  it("debería lanzar error para usuario con memberships undefined", () => {
    const user = {
      id: "user4",
      firstName: "Ana",
      lastName: "Martínez",
      email: "ana@test.com",
      role: "worker",
    };

    assert.throws(
      () => resolveSessionFromUser(user),
      { message: "Tu cuenta no tiene ningún negocio asociado" }
    );
  });
});

import { handleLoginResult } from "../../src/controllers/auth.controller.js";

describe("login session rotation", () => {
  const user = { id: "new-user", role: "superadmin", memberships: [] };
  it("rotates before saving authenticated identity and discards previous context", () => {
    const events = [];
    const req = { session: { originalUser: { id: "old" }, regenerate(cb) {
      events.push("rotate");
      req.session = { save(done) { events.push("save"); done(); } };
      cb();
    } } };
    const res = { status(code) { assert.equal(code, 200); return this; }, json() { events.push("respond"); } };
    handleLoginResult(req, res, assert.fail, user, "ok");
    assert.deepEqual(events, ["rotate", "save", "respond"]);
    assert.equal(req.session.user.id, "new-user");
    assert.equal(req.session.originalUser, undefined);
  });
  it("does not authenticate when regeneration fails", () => {
    const error = new Error("store unavailable");
    const req = { session: { regenerate(cb) { cb(error); } } };
    let received;
    handleLoginResult(req, {}, err => { received = err; }, user, "ok");
    assert.equal(received, error);
    assert.equal(req.session.user, undefined);
  });
});
