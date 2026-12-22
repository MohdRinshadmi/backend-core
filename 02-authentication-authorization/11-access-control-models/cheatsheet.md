# RBAC, ABAC and ReBAC — Cheat Sheet

| | RBAC | ABAC | ReBAC |
|---|---|---|---|
| Based on | Role | Attributes | Relationships |
| Example | Editor may publish | Amount ≤ 10,000 in own region | Viewer of folder sees its files |
| Easy to audit | ✅ | ❌ | partly |
| Tools | Any database | OPA, Cedar | OpenFGA, SpiceDB |

```sql
CREATE TABLE memberships (user_id bigint, tenant_id bigint, role text, PRIMARY KEY (user_id, tenant_id));
CREATE TABLE role_permissions (role text, permission text, PRIMARY KEY (role, permission));

SELECT EXISTS (
  SELECT 1 FROM memberships m JOIN role_permissions p USING (role)
  WHERE m.user_id = $1 AND m.tenant_id = $2 AND p.permission = 'invoice:approve'
);
```

```ts
if (!can(user, "invoice:approve", invoice)) throw new Forbidden();     // not: user.role === "manager"
```
