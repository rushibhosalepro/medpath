MATCH (d:Drug)-[r:SUBSTRATE_OF|INHIBITS|INDUCES]->(e:Enzyme)
RETURN d.id AS id, d.name AS name, d.kind AS kind, type(r) AS rel, e.name AS enzyme, coalesce(r.strength, r.sensitivity) AS level
ORDER BY e.name, rel, name
