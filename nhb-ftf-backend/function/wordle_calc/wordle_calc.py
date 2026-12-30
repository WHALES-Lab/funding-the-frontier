import re
import pandas as pd
from collections import Counter

from nltk.corpus import stopwords
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

stop_words_sklearn = set(ENGLISH_STOP_WORDS)
stop_words_nltk = set(stopwords.words("english"))

# Merge two stop words list
stop_words = stop_words_sklearn.union(stop_words_nltk)

# Extra stop words: digits and NaN-related terms
stop_words.update(
    [
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
        "9",
        "0",
        "nan",
        "null",
        "none",
        "na",
    ]
)


def calc_top_frequent_words(df_entity_to_title, top_k=50, top_k_3=3):
    """Count the most frequent title words, without stop words.

    Args:
      df_entity_to_title: Dataframe with a 'title' column.
      top_k: Number of top words to return with their counts.
      top_k_3: Number of top words to return without counts.

    Returns:
      tuple: (top_k_words, top_k_3_words): the top_k (word, count) pairs and the
      top_k_3 words.
    """
    # Convert all titles to lowercase once
    titles_lower = df_entity_to_title["title"].str.lower().fillna("")

    # Extract all words at once using vectorized operations
    all_words = titles_lower.str.findall(r"\w+").explode()

    # Remove any remaining NaN values and empty strings
    all_words = all_words.dropna()
    all_words = all_words[all_words != ""]

    # Filter stopwords vectorized
    filtered_words = all_words[~all_words.isin(stop_words)]

    # Additional filter: remove words that are numeric strings or common NaN representations
    filtered_words = filtered_words[
        ~filtered_words.str.lower().isin(["nan", "null", "none", "na"])
    ]

    # Convert to list and filter out any remaining NaN values before Counter
    filtered_words_list = [
        word
        for word in filtered_words.tolist()
        if pd.notna(word) and word != "" and str(word).lower() != "nan"
    ]

    # Count frequencies
    word_counts = Counter(filtered_words_list)

    top_k_words = word_counts.most_common(top_k)
    top_k_3_words = [word for word, _ in top_k_words[:top_k_3]]

    return top_k_words, top_k_3_words


def calc_word_frequency_with_timeline(
    df_entity_to_title,
    top_k_words,
    top_k_3_words,
    year_attr_name,
    year_min=2000,
    year_max=2025,
):
    """Build the wordle data, with yearly counts for the top_k_3 words.

    Args:
      df_entity_to_title: Dataframe with 'title_lower' and 'year_str' columns.
      top_k_words: (word, count) pairs.
      top_k_3_words: Words that get a timeline.
      year_attr_name: Year column name.
      year_min: First year of the timeline.
      year_max: End year of the timeline (exclusive).

    Returns:
      list: Dicts with 'word', 'frequency' and 'timeline' (empty except for
          top_k_3_words).
    """
    # Create a dictionary for each of the top 3 words, where each word maps to a dictionary of years (as strings) from year_min up to (but not including) year_max, each initialized to 0.
    word_timeline = {
        word: {str(year): 0 for year in range(year_min, year_max)}
        for word in top_k_3_words
    }

    for word in top_k_3_words:
        # Whole-word match, count occurrences per title (consistent with Counter tokenization)
        pattern = rf"\b{re.escape(word)}\b"
        occ = df_entity_to_title["title_lower"].str.count(pattern)

        year_counts = occ.groupby(df_entity_to_title["year_str"]).sum()

        # Update timeline
        for year, count in year_counts.items():
            if year in word_timeline[word]:
                word_timeline[word][year] = count

    # Build result
    wordle_data = []
    for word, freq in top_k_words:
        # Final safety check: skip any NaN words
        if pd.isna(word) or word is None or str(word).lower() == "nan":
            continue

        if word in top_k_3_words:
            data = {
                "word": word,
                "frequency": freq,
                "timeline": [
                    {"time": year, "value": count}
                    for year, count in word_timeline[word].items()
                ],
            }
        else:
            data = {"word": word, "frequency": freq, "timeline": []}
        wordle_data.append(data)

    return wordle_data


def calc_word_frequency(df_entity_to_title, entity, grant_wordle_type=None):
    """Calculate the wordle data of the entity titles.

    At most 1000 titles are used (random sample).

    Args:
      df_entity_to_title: Dataframe with the titles and years of the entities.
      entity: 'grant' or an impact entity ('paper', 'patent', ...).
      grant_wordle_type: 'historical' or 'predicted' (grants only).

    Returns:
      list: Word dicts with 'word', 'frequency' and 'timeline'.
    """
    year_attr_name = "start_year" if entity == "grant" else "year"
    if entity == "grant":
        if grant_wordle_type == "predicted":
            year_min = 2021
            year_max = 2022  # Recent years (prediction model only predict grants with start_year == 2021, 2021 is the latest year in the dataset)
        else:
            year_min = 2000
            year_max = 2021  # Historical years
    else:
        year_min = 2000
        year_max = 2022  # All years

    df_work = df_entity_to_title.copy()
    if len(df_entity_to_title) > 1000:  # 1000 is the max number of rows for wordle
        df_work = df_work.sample(n=1000, random_state=1)
    else:
        pass
    # Convert columns to lower case and convert year to string
    df_work["title_lower"] = df_work["title"].str.lower().fillna("")
    df_work["year_str"] = df_work[year_attr_name].astype(int).astype(str)
    # Filter df_work by year_range
    valid_years = [str(year) for year in range(year_min, year_max)]
    df_work = df_work[df_work["year_str"].isin(valid_years)]

    # Calc top_k_words, top_k_3_words
    top_k_words, top_k_3_words = calc_top_frequent_words(df_work, top_k=50, top_k_3=3)

    # Calc wordle data
    wordle_data = calc_word_frequency_with_timeline(
        df_work,
        top_k_words,
        top_k_3_words,
        year_attr_name,
        year_min=year_min,
        year_max=year_max,
    )

    return wordle_data
