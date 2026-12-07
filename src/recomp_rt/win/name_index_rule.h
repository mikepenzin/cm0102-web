/* The name index of a nation, without game memory (0.7.4 slice 32, issue 202): the rule for the runtime
 * (name_index.c) and the test (tests/seasons/test_name_index.c). */
#ifndef NAME_INDEX_RULE_H
#define NAME_INDEX_RULE_H

#define NAME_ROW_SIZE 0x3c      /* a row of first_names.dat, second_names.dat and common_names.dat */
#define NAME_ROW_NATION 0x37u   /* s32: the nation of the name; a value below 0 or over the last nation is no nation */
#define NAME_ROW_WEIGHT 0x3bu   /* s8: how common the name is */

/* The longest run of rows of one nation. */
typedef struct {
    int row;                    /* its first row */
    int count;                  /* its rows */
    int weight;                 /* the sum of the weights of its rows */
    int runs;                   /* the runs of the nation in the table: 0 for a nation with no rows */
} NameRun;

/* The runs of each nation in a name table, as the original reads it at 0x539750 (second names from 0x539880, first
 * names from 0x539932, common names from 0x539a03): a run is rows of one nation in a row, and a row with no
 * nation does not end a run. The original gives each nation the last run that a later row of another nation
 * ends, and the last run of the table to nobody. A table with the rows of a nation in two places (names that a
 * database maker added at the end of the table) gives that nation a short run. This gives each nation its
 * longest run, the first of two of the same length. `best` has `nations` entries. */
void name_index_runs(const unsigned char *table, int rows, int nations, NameRun *best);

#endif
