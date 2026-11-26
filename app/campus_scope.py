"""Resolve explicit campus mentions before choosing the retrieval filter."""
import re

ALIASES = {'通州': '通州校区', '中关村': '中关村校区', '苏州': '苏州校区'}


def explicit_campus(question):
    """Return (target, ambiguous). Multiple targets require clarification."""
    mentions = list(re.finditer('|'.join(ALIASES), question))
    targets = set()
    for match in mentions:
        # Handle explicit corrections such as “不是通州，是中关村”.
        if re.search(r'(?:不是|不要|不问|不在|别用|非)\s*$', question[:match.start()]):
            continue
        targets.add(ALIASES[match.group()])
    return (next(iter(targets)), False) if len(targets) == 1 else (None, bool(mentions))
