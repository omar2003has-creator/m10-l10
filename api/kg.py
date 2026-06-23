"""Wraps the vendored W9B deterministic NL→Cypher mapper."""
from .w9b_mapper.mapper import map_question
from .w9b_mapper.errors import UnsupportedQueryError
from .w9b_mapper.shapes import SUPPORTED_PATTERNS


def wrap_kg_query(question: str):
    return map_question(question)