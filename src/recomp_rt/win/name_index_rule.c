/* The name index rule (0.7.4 slice 32, issue 202), without game memory: name_index_rule.h. */
#include "name_index_rule.h"

#include <string.h>

static int nation_of(const unsigned char *row)
{
    int v;
    memcpy(&v, row + NAME_ROW_NATION, sizeof v);
    return v;
}

void name_index_runs(const unsigned char *table, int rows, int nations, NameRun *best)
{
    memset(best, 0, (size_t)nations * sizeof *best);
    int cur = -1, start = 0, count = 0, weight = 0;
    for (int i = 0; i <= rows; i++) {
        const unsigned char *row = table + (size_t)i * NAME_ROW_SIZE;
        int n = i < rows ? nation_of(row) : -1;
        if (i < rows && (n < 0 || n >= nations)) continue;
        if (i < rows && n == cur) {
            count++;
            weight += (signed char)row[NAME_ROW_WEIGHT];
            continue;
        }
        if (cur >= 0) {
            NameRun *b = &best[cur];
            if (count > b->count) b->row = start, b->count = count, b->weight = weight;
            b->runs++;
        }
        if (i == rows) break;
        cur = n;
        start = i;
        count = 1;
        weight = (signed char)row[NAME_ROW_WEIGHT];
    }
}
