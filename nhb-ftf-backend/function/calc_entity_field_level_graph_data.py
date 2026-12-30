"""Helpers for the entity-field level citation graph, used by `mainview_bigquery`."""

import logging
from enum import Enum

import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)


class ImpactType(Enum):
    DIRECT = "direct"
    INDIRECT = "indirect"


class OutputDataStructureFactory:
    """Entities of the output data, by impact type."""

    IMPACT_ENTITIES = {
        ImpactType.DIRECT: ["grant", "paper", "patent", "clinical_trial"],
        ImpactType.INDIRECT: [
            "grant",
            "paper",
            "patent",
            "clinical_trial",
            "policy",
            "newsfeed",
        ],
    }


def df_to_tree(entity, df, entity_lowest_field_level):
    """Build the field hierarchy tree of an entity from its field groups.

    Args:
      entity: Entity name, used as root name and type.
      df: Field group dataframe with L0..Ln columns and 'node_size'.
      entity_lowest_field_level: Lowest field level, e.g. 'L2'.

    Returns:
      dict: Root node with nested 'children', sorted by value (descending).
    """
    lowest_field_level_numerical = pd.to_numeric(entity_lowest_field_level[1:])
    field_level_col_list = list(
        map(lambda x: f"L{x}", list(range(0, lowest_field_level_numerical + 1)))
    )
    tree = {
        "name": entity,
        "type": entity,
        "x": -1,  # Placeholder position
        "y": -1,
        "radius": -1,  # Placeholder size
        "children": [],
    }

    def add_children(node, group, level_idx):
        """Add the child nodes of `node` for one field level, recursively.

        Args:
          node: Tree node, updated in place.
          group: Dataframe rows of this node.
          level_idx: Index of the field level column to group by.
        """
        if level_idx < len(field_level_col_list):
            level = field_level_col_list[level_idx]
            children = []
            for value, subgroup in group.groupby(level):
                child = {
                    "name": str(value),
                    "value": subgroup["node_size"].sum(),
                    "children": [],
                }
                add_children(child, subgroup, level_idx + 1)
                if child["children"]:
                    # Sort child nodes before deleting 'value' if it's not a leaf node
                    child["children"] = sorted(
                        child["children"], key=lambda x: x.get("value", 0), reverse=True
                    )
                    del child["value"]
                children.append(child)
            # Sort children at the current level by 'value' in descending order before appending
            node["children"] = sorted(
                children, key=lambda x: x.get("value", 0), reverse=True
            )

    add_children(tree, df, 0)
    return tree


def convert_int64_to_int(data):
    """Convert numpy int64 values in nested dicts and lists to int.

    Args:
      data: Value, dict or list.

    Returns:
      The data with numpy int64 values replaced by int.
    """
    if isinstance(data, dict):
        return {k: convert_int64_to_int(v) for k, v in data.items()}
    elif isinstance(data, list):
        return [convert_int64_to_int(element) for element in data]
    elif isinstance(data, np.int64):
        return int(data)
    else:
        return data


def filter_top_k_entity_group(
    df_entity_group_node,
    top_k_field,
    entity,
    calc_highlighted_node_size=False,
    entity_lowest_field_level=None,
    top_k_entity_field_code_list=None,
):
    """Split the field group nodes into the top-k nodes and the rest.

    Args:
      df_entity_group_node: Field group nodes sorted by node size.
      top_k_field: Number of top fields to keep (all-data calculation).
      entity: Entity name.
      calc_highlighted_node_size: True for the highlighted-node calculation.
      entity_lowest_field_level: Lowest field level column (highlighted calculation).
      top_k_entity_field_code_list: Global top-k field codes (highlighted calculation).

    Returns:
      Tuple (df_entity_group_node_topK, df_entity_group_node_non_topK).
    """
    if not calc_highlighted_node_size:
        if len(df_entity_group_node) > top_k_field:
            df_entity_group_node_topK = df_entity_group_node.head(top_k_field)
            df_entity_group_node_non_topK = df_entity_group_node.iloc[top_k_field:]
        else:
            df_entity_group_node_topK = df_entity_group_node
            df_entity_group_node_non_topK = pd.DataFrame(
                columns=df_entity_group_node.columns
            )
            logger.debug(
                f"number of group ({len(df_entity_group_node)}) is less than top_k_field, so no need to filter!"
            )
    else:
        if top_k_entity_field_code_list:
            df_entity_group_node_topK = df_entity_group_node[
                df_entity_group_node[entity_lowest_field_level].isin(
                    top_k_entity_field_code_list
                )
            ]
            df_entity_group_node_non_topK = df_entity_group_node[
                ~df_entity_group_node[entity_lowest_field_level].isin(
                    top_k_entity_field_code_list
                )
            ]
        else:
            logger.debug(
                "top_k_entity_field_code_list is not provided, so no need to filter!"
            )
            df_entity_group_node_topK = df_entity_group_node
            df_entity_group_node_non_topK = pd.DataFrame(
                columns=df_entity_group_node.columns
            )

    return df_entity_group_node_topK, df_entity_group_node_non_topK
