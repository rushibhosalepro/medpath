MATCH (a:Drug)-[r:INTERACTS_WITH]->(b:Drug)
RETURN a.id AS a, b.id AS b, r.level AS level
